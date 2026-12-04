import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { outputFileName } from '../src/core/convert';
import { planFilaments } from '../src/core/filaments';
import { resolveMotionValue } from '../src/core/settings';
import type { PrinterBundle, SourceFilament, Target } from '../src/core/types';
import { fileNameFromPath, modelIdFromPath, modelNameFromTitle } from '../src/extension/names';

const root = join(__dirname, '..');

describe('names from the page', () => {
  it.each([
    ['Low-poly Fox | MakerWorld', 'Low-poly Fox'],
    ['Low-poly Fox - MakerWorld: Download Free 3D Models', 'Low-poly Fox'],
    ['Wall-E - Remix | Stand - MakerWorld', 'Wall-E - Remix | Stand'],
    ['A plain title', 'A plain title'],
    ['', 'makerworld-model'],
  ])('%j -> %j', (title, name) => expect(modelNameFromTitle(title)).toBe(name));

  it('survives a malformed escape in a link', () => {
    expect(fileNameFromPath('/a/100%.3mf')).toBe('100%.3mf');
    expect(fileNameFromPath('/a/My%20Model.3mf')).toBe('My Model.3mf');
  });

  // The result panel belongs to one model; MakerWorld moves between models without a reload.
  it.each([
    ['/en/models/1531474-practical-headband', '1531474'],
    ['/models/1531474', '1531474'],
    ['/th/models/2087190-clausy-the-chibi-santa-claus/comments', '2087190'],
    ['/en/search/models', null],
    ['/en', null],
  ])('model of %j is %j', (path, id) => expect(modelIdFromPath(path)).toBe(id));
});

describe('file names browsers refuse', () => {
  it.each([
    ['name.3mf', 'name-i7.3mf'],
    ['  spaced  .3mf', 'spaced-i7.3mf'],
    ['trailing dots....3mf', 'trailing dots-i7.3mf'],
    ['...hidden.3mf', 'hidden-i7.3mf'],
    ['tab\there.3mf', 'tab_here-i7.3mf'],
    ['~tilde.3mf', 'tilde-i7.3mf'],
    ['CON.3mf', '_CON-i7.3mf'],
    ['โมเดล ทดสอบ.3mf', 'โมเดล ทดสอบ-i7.3mf'],
  ])('%j -> %j', (input, expected) => expect(outputFileName(input, 'i7')).toBe(expected));

  it('keeps a very long name within what file systems accept', () => {
    expect(outputFileName(`${'x'.repeat(400)}.3mf`, 'i7').length).toBeLessThanOrEqual(200);
  });
});

describe('a preset value of 0', () => {
  it('means no limit, so the creator keeps their value', () => {
    expect(resolveMotionValue(50, 0)).toBe(50);
  });
  it('does not change the rule for real limits', () => {
    expect(resolveMotionValue(300, 200)).toBe(200);
    expect(resolveMotionValue(100, 200)).toBe(100);
    expect(resolveMotionValue(0, 200)).toBe(0);
  });
});

describe('merging when one plate has too many filaments', () => {
  const filament = (slot: number, colour: string): SourceFilament =>
    ({ slot, colour, type: 'PLA', name: 'Generic PLA', used: true }) as unknown as SourceFilament;
  const printer = JSON.parse(readFileSync(join(root, 'src/assets/printers/sparkx-i7.json'), 'utf8')) as PrinterBundle;
  const target: Target = { printer, nozzle: '0.4', machineName: printer.nozzles['0.4']!, slots: 2 };
  const colours = ['#FF0000', '#EE0000', '#0000FF', '#00FF00', '#FFFF00', '#FF00FF'];
  const source = colours.map((colour, index) => filament(index + 1, colour));

  it('merges only what that plate needs and leaves other plates alone', () => {
    const plates = [[1, 2, 3], [4, 5], [6]];
    const plan = planFilaments(source, { family: 'generic', overflow: 'merge', plates }, target, []);
    expect(plan.merges).toEqual([{ from: 2, into: 1 }]);
    expect(plan.target).toHaveLength(5);
    for (const plate of plates) expect(new Set(plate.map((slot) => plan.slotMap[slot])).size).toBeLessThanOrEqual(2);
  });

  it('still merges the whole project to the slot count without plate data', () => {
    const plan = planFilaments(source, { family: 'generic', overflow: 'merge' }, target, []);
    expect(plan.target).toHaveLength(2);
  });
});

describe('the page hook', () => {
  type Posted = { type: string; status?: number; url?: string };

  async function load() {
    const bundled = await build({ entryPoints: [join(root, 'src/extension/injected.ts')], bundle: true, format: 'iife', write: false, logLevel: 'silent' });
    const dom = new JSDOM('', { url: 'https://makerworld.com/en/models/1', runScripts: 'outside-only', pretendToBeVisual: true });
    const window = dom.window as unknown as Window & typeof globalThis & { eval: (code: string) => void };
    const pending: ((response: unknown) => void)[] = [];
    const opened: string[] = [];
    Object.assign(window, {
      fetch: () => new Promise((resolve) => pending.push(resolve)),
      open: (url: string) => (opened.push(url), null),
    });
    window.eval(bundled.outputFiles[0]!.text);
    const posted: Posted[] = [];
    window.addEventListener('message', (event: MessageEvent<Posted & { channel?: string }>) => {
      if (event.data?.channel && !['arm', 'disarm'].includes(event.data.type)) posted.push(event.data);
    });
    const tick = () => new Promise((resolve) => setTimeout(resolve, 20));
    const tell = async (type: 'arm' | 'disarm') => {
      window.dispatchEvent(new window.MessageEvent('message', { source: window, data: { channel: 'makerworld-converter', type } }));
      await tick();
    };
    const response = (status = 200) => ({ status, clone: () => ({ arrayBuffer: async () => new ArrayBuffer(4) }) });
    return { window, pending, opened, posted, tell, tick, response };
  }

  it('drops an answer that arrives after its run ended', async () => {
    const { window, pending, posted, tell, tick, response } = await load();
    await tell('arm');
    void window.fetch('https://makerworld.com/api/f3mf?id=1');
    await tell('disarm');
    await tell('arm');
    pending[0]!(response());
    await tick();
    expect(posted.filter((m) => m.type === 'captured')).toEqual([]);

    void window.fetch('https://makerworld.com/api/f3mf?id=2');
    pending[1]!(response());
    await tick();
    expect(posted.filter((m) => m.type === 'captured')).toHaveLength(1);
  });

  it('reports a failed answer by status, leaving the wording to the translated side', async () => {
    const { window, pending, posted, tell, tick, response } = await load();
    await tell('arm');
    void window.fetch('https://makerworld.com/api/f3mf?id=1');
    pending[0]!(response(403));
    await tick();
    expect(posted.find((m) => m.type === 'capture-failed')).toMatchObject({ status: 403 });
  });

  it('keeps the original file from opening just after the capture', async () => {
    const { window, pending, opened, tell, tick, response } = await load();
    await tell('arm');
    void window.fetch('https://makerworld.com/api/f3mf?id=1');
    pending[0]!(response());
    await tick();
    expect(window.open('https://cdn.example/model.3mf')).toBeNull();
    expect(opened).toEqual([]);
    window.open('https://example.com/page.html');
    expect(opened).toEqual(['https://example.com/page.html']);
  });
});

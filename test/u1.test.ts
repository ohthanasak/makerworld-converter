import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { keepNativeU1, summarizeU1Settings } from '../src/extension/u1';

const root = join(__dirname, '..');
const PROJECT_SETTINGS = 'Metadata/project_settings.config';

describe('a project already made for the U1', () => {
  const project = (printerModel: string) =>
    zipSync({
      [PROJECT_SETTINGS]: strToU8(
        JSON.stringify({
          printer_model: printerModel,
          print_settings_id: '0.20mm Standard @Snapmaker U1 (0.4 nozzle)',
          nozzle_diameter: ['0.4'],
          filament_colour: ['#123456', '#654321'],
          filament_type: ['PLA', 'PLA'],
          filament_settings_id: ['Snapmaker PLA Basic @U1', 'Snapmaker PLA Basic @U1'],
        }),
      ),
    });

  it('comes back byte for byte', () => {
    const input = project('Snapmaker U1');
    const kept = keepNativeU1(input, '0.4');
    expect(kept?.data).toBe(input);
    expect(kept?.report.process).toBe('0.20mm Standard @Snapmaker U1 (0.4 nozzle)');
    expect(kept?.report.filaments.map((f) => f.colour)).toEqual(['#123456', '#654321']);
    expect(kept?.report.otherNozzle).toBeUndefined();
  });

  it('says so when the settings name another nozzle', () => {
    const report = keepNativeU1(project('Snapmaker U1'), '0.6')?.report;
    expect(report?.nozzle).toBe('0.4');
    expect(report?.otherNozzle).toBe('0.6');
  });

  it('leaves a project for any other printer to the converter', () => {
    expect(keepNativeU1(project('Bambu Lab X1 Carbon'), '0.4')).toBeNull();
  });

  it('leaves an unreadable file to the converter, which reports it', () => {
    expect(keepNativeU1(strToU8('not a zip'), '0.4')).toBeNull();
  });
});

describe('the report on a U1 project', () => {
  const settings = (colours: string[]) => ({
    print_settings_id: '0.20mm Standard @Snapmaker U1 (0.4 nozzle)',
    nozzle_diameter: ['0.4', '0.4', '0.4', '0.4'],
    filament_colour: colours,
    filament_type: colours.map(() => 'PLA'),
    filament_settings_id: colours.map(() => 'Generic PLA @U1'),
  });

  it('shows only the filaments that print, under their own slot numbers', () => {
    const colours = ['#111111', '#222222', '#333333', '#44444480', '#555555'];
    const report = summarizeU1Settings(settings(colours), { used: [2, 4], maxPerPlate: 2 });
    expect(report.filaments.map((f) => [f.slot, f.colour])).toEqual([[2, '#222222'], [4, '#444444']]);
  });

  it('warns only when one plate needs more than the U1 has toolheads', () => {
    const colours = ['#111111', '#222222', '#333333', '#444444', '#555555'];
    expect(summarizeU1Settings(settings(colours), { used: [1, 2, 3, 4, 5], maxPerPlate: 4 }).tooManyOnPlate).toBeUndefined();
    expect(summarizeU1Settings(settings(colours), { used: [1, 2, 3, 4, 5], maxPerPlate: 5 }).tooManyOnPlate).toBe(5);
  });
});

describe('the extension without the earlier U1 engine', () => {
  it('loads nothing that the build no longer writes', () => {
    const manifest = readFileSync(join(root, 'src/extension/manifest.json'), 'utf8');
    const options = readFileSync(join(root, 'src/extension/options.html'), 'utf8');
    expect(manifest).not.toMatch(/u1-engine|u1-machine|assets\/profiles/);
    expect(options).not.toMatch(/u1-engine/);
  });

  it('has a Thai version of every U1 string', () => {
    const source = readFileSync(join(root, 'src/extension/i18n.ts'), 'utf8');
    const thaiStart = source.indexOf('const THAI');
    expect(thaiStart).toBeGreaterThan(0);
    const keys = [...source.slice(0, thaiStart).matchAll(/^ {2}'((?:report\.u1|options\.u1)[^']*)':/gm)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(5);
    for (const key of keys) {
      const line = source.slice(thaiStart).match(new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*'([^']*)'`));
      expect(line?.[1], key).toMatch(/[฀-๿]/);
    }
  });
});

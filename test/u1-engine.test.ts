import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import engineFiles from '../scripts/u1-engine-files.json';
import machineJson from '../src/assets/u1-machine.json';
import { t, u1ActionText, u1WarningText } from '../src/extension/i18n';
import {
  convertForU1,
  finishU1Settings,
  flattenFilamentVariants,
  installedProcessName,
  summarizeU1Project,
  U1_FLOW_LIMIT_LOST,
  u1FilamentPreset,
  type U1Machine,
  type U1Project,
} from '../src/extension/u1';

const machine = machineJson as unknown as U1Machine;

const root = join(__dirname, '..');
const vendor = join(root, 'vendor/makerworld-to-snapmaker-u1');
const PROJECT_SETTINGS = 'Metadata/project_settings.config';

type Convert = (input: Uint8Array, options: Record<string, unknown>) => Promise<Uint8Array>;

/** Runs the vendored scripts the way the extension does: one shared global scope. */
function loadEngine(): Convert {
  const { window } = new JSDOM('');
  const quiet = () => undefined;
  const sandbox: Record<string, unknown> = {
    console: { ...console, log: quiet, info: quiet, table: quiet, group: quiet, groupCollapsed: quiet, groupEnd: quiet, debug: quiet, warn: quiet },
    DOMParser: window.DOMParser,
    XMLSerializer: window.XMLSerializer,
    performance,
    TextEncoder,
    TextDecoder,
    setTimeout,
    clearTimeout,
    setImmediate,
    chrome: { runtime: { getManifest: () => ({ version: 'test' }), getURL: (path: string) => path } },
    fetch: async (path: string) => {
      const file = join(vendor, path);
      if (!existsSync(file)) return { ok: false, status: 404 };
      const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
      return { ok: true, status: 200, json: async () => JSON.parse(text) };
    },
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  createContext(sandbox);
  runInContext(engineFiles.map((file) => readFileSync(join(vendor, file), 'utf8')).join('\n;\n'), sandbox);
  return sandbox.convertToU1 as Convert;
}

/** A two-colour Bambu project with one cube, built here so the test needs no downloads. */
function bambuProject(): Uint8Array {
  const settings = {
    printer_settings_id: 'Bambu Lab X1 Carbon 0.4 nozzle',
    print_settings_id: '0.20mm Standard @BBL X1C',
    printer_model: 'Bambu Lab X1 Carbon',
    nozzle_diameter: ['0.4'],
    printable_area: ['0x0', '256x0', '256x256', '0x256'],
    printable_height: '250',
    filament_colour: ['#FF0000', '#00FF00'],
    filament_type: ['PLA', 'PETG'],
    filament_settings_id: ['Bambu PLA Basic @BBL X1C', 'Bambu PETG Basic @BBL X1C'],
    different_settings_to_system: ['', '', '', ''],
  };
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
 <metadata name="Application">BambuStudio-02.02.00.85</metadata>
 <resources><object id="1" type="model"><mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="10" y="0" z="0"/><vertex x="0" y="10" z="0"/><vertex x="0" y="0" z="10"/></vertices><triangles><triangle v1="0" v2="2" v3="1"/><triangle v1="0" v2="1" v3="3"/><triangle v1="1" v2="2" v3="3"/><triangle v1="0" v2="3" v3="2"/></triangles></mesh></object></resources>
 <build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 128 128 0" printable="1"/></build>
</model>`;
  const modelSettings = `<?xml version="1.0" encoding="UTF-8"?>
<config>
  <object id="1"><metadata key="name" value="cube"/><metadata key="extruder" value="2"/></object>
  <plate><metadata key="plater_id" value="1"/><model_instance><metadata key="object_id" value="1"/><metadata key="instance_id" value="0"/></model_instance></plate>
</config>`;
  return zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '3D/3dmodel.model': strToU8(model),
    [PROJECT_SETTINGS]: strToU8(JSON.stringify(settings)),
    'Metadata/model_settings.config': strToU8(modelSettings),
  });
}

const settingsOf = (output: Uint8Array) => JSON.parse(strFromU8(unzipSync(output)[PROJECT_SETTINGS]!)) as Record<string, unknown>;

describe('the vendored Snapmaker U1 engine', () => {
  const convert = loadEngine();

  it('turns a Bambu project into a U1 project', async () => {
    let project: U1Project = {};
    const output = await convert(bambuProject(), { debugReport: false, onProjectReport: (p: U1Project) => (project = p) });
    const settings = settingsOf(output);
    expect(settings.printer_model).toBe('Snapmaker U1');
    expect(settings.printer_settings_id).toBe('Snapmaker U1 (0.4 nozzle)');
    expect(settings.printable_area).toEqual(['0.5x1', '270.5x1', '270.5x271', '0.5x271']);
    expect(settings.nozzle_diameter).toEqual(['0.4', '0.4', '0.4', '0.4']);
    expect((settings.filament_colour as string[]).slice(0, 2).map((c) => c.toUpperCase().slice(0, 7))).toEqual(['#FF0000', '#00FF00']);
    expect(settings.filament_type).toEqual(['PLA', 'PETG', 'PLA', 'PLA']);

    const report = summarizeU1Project(project);
    expect(report.sourceProcess).toBe('0.20mm Standard @BBL X1C');
    expect(report.targetProcess).toContain('@Snapmaker U1 (0.4 nozzle)');
    expect(report.filaments.map((f) => f.colour.toUpperCase())).toEqual(['#FF0000', '#00FF00']);
  });

  it('fails on a file that is not a 3MF', async () => {
    await expect(convert(strToU8('not a zip'), { debugReport: false })).rejects.toThrow();
  });

  const samples = ['makerworld', 'snapmaker']
    .map((folder) => join(root, '3mf-files', folder))
    .filter(existsSync)
    .flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith('.3mf')).map((name) => join(folder, name)));

  it.skipIf(samples.length === 0)('converts every real project on disk', { timeout: 120_000 }, async () => {
    for (const file of samples) {
      const settings = settingsOf(await convert(new Uint8Array(readFileSync(file)), { debugReport: false }));
      expect(settings.printer_model, file).toBe('Snapmaker U1');
      // These two made slicers crash or warn when upstream got them wrong (its v1.4.1).
      expect(settings.filament_adaptive_volumetric_speed ?? 'absent', file).not.toBe('');
      expect(Number(String(settings.raft_first_layer_expansion ?? 0)), file).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('the U1 report', () => {
  const project = (colours: string[], source: number): U1Project => ({
    original: { settings: { print_settings_id: '0.20mm Standard @BBL X1C' } },
    filaments: { source: Array.from({ length: source }) },
    compatibility: { warnings: ['careful'], actions: [{ reason: 'brim off' }, {}] },
    u1: {
      settings: {
        print_settings_id: '0.20 Standard @Snapmaker U1 (0.4 nozzle)',
        nozzle_diameter: ['0.4', '0.4', '0.4', '0.4'],
        filament_colour: colours,
        filament_type: colours.map(() => 'PLA'),
        filament_settings_id: colours.map(() => 'Generic PLA'),
      },
    },
  });

  it('leaves out the filaments added only to pad the list', () => {
    const report = summarizeU1Project(project(['#111111', '#FFFFFFFF', '#FFFFFFFF', '#FFFFFFFF'], 1));
    expect(report.filaments).toEqual([{ slot: 1, colour: '#111111', type: 'PLA', preset: 'Generic PLA' }]);
    expect(report.tooManyOnPlate).toBeUndefined();
    expect(report.nozzle).toBe('0.4');
  });

  it('shows only the filaments that print, under their own slot numbers', () => {
    const colours = ['#111111', '#222222', '#333333', '#44444480', '#555555'];
    const report = summarizeU1Project(project(colours, 5), { usage: { used: [2, 4], maxPerPlate: 2 } });
    expect(report.filaments.map((f) => [f.slot, f.colour])).toEqual([[2, '#222222'], [4, '#444444']]);
  });

  it('warns only when one plate needs more than the U1 has toolheads', () => {
    const colours = ['#111111', '#222222', '#333333', '#444444', '#555555'];
    expect(summarizeU1Project(project(colours, 5), { usage: { used: [1, 2, 3, 4, 5], maxPerPlate: 3 } }).tooManyOnPlate).toBeUndefined();
    expect(summarizeU1Project(project(colours, 5), { usage: { used: [1, 2, 3, 4, 5], maxPerPlate: 5 } }).tooManyOnPlate).toBe(5);
  });

  it('passes on what the engine reported', () => {
    const report = summarizeU1Project(project(['#111111'], 1));
    expect(report.warnings).toEqual(['careful']);
    expect(report.actions).toEqual([{ id: '', reason: 'brim off' }]);
  });

  it('notices when the project was made for another nozzle', () => {
    const made = project(['#111111'], 1);
    made.original!.settings!.nozzle_diameter = ['0.6'];
    expect(summarizeU1Project(made).otherNozzle).toBe('0.6');
    expect(summarizeU1Project(project(['#111111'], 1)).otherNozzle).toBeUndefined();
  });
});

describe('correcting what the engine wrote', () => {
  it.each([
    ['0.20 Standard @Snapmaker U1 (0.4 nozzle)', '0.20mm Standard @Snapmaker U1 (0.4 nozzle)'],
    ['0.20mm Standard @Snapmaker U1 (0.4 nozzle)', '0.20mm Standard @Snapmaker U1 (0.4 nozzle)'],
    // A style Snapmaker Orca no longer has: the same layer height, in its Standard form.
    ['0.20 Strength @Snapmaker U1 (0.4 nozzle)', '0.20mm Standard @Snapmaker U1 (0.4 nozzle)'],
    ['0.40 Strength @Snapmaker U1 (0.8 nozzle)', '0.40mm Strength @Snapmaker U1 (0.8 nozzle)'],
    // No Standard at this height, but another preset for this nozzle has it.
    ['0.08 Standard @Snapmaker U1 (0.2 nozzle)', '0.08mm High Quality @Snapmaker U1 (0.2 nozzle)'],
    // Nothing at this height: leave the name alone rather than claim another layer height.
    ['0.06 Standard @Snapmaker U1 (0.2 nozzle)', '0.06 Standard @Snapmaker U1 (0.2 nozzle)'],
    ['something else', 'something else'],
  ])('%j -> %j', (name, expected) => expect(installedProcessName(name, machine.processes)).toBe(expected));

  it('does not count the system G-code as a change to the printer', () => {
    const diff = ['a', '', '', '', '', 'machine_start_gcode;printable_height;machine_end_gcode'];
    const out = finishU1Settings({ different_settings_to_system: diff, print_settings_id: 'x' }, machine, '0.4');
    expect((out.different_settings_to_system as string[])[5]).toBe('printable_height');
    expect((out.different_settings_to_system as string[])[0]).toBe('a');
  });

  it('finds the printer\'s differences after all the filaments of a larger project', () => {
    const diff = ['', '', '', '', '', 'filament_flow_ratio;machine_start_gcode', '', 'machine_start_gcode;printable_height'];
    const names = ['a', 'b', 'c', 'd', 'e', 'f'];
    const out = finishU1Settings({ different_settings_to_system: diff, filament_settings_id: names, print_settings_id: 'x' }, machine, '0.4');
    expect((out.different_settings_to_system as string[])[7]).toBe('printable_height');
    expect((out.different_settings_to_system as string[])[5]).toContain('filament_flow_ratio');
  });

  it('fills the blanks the engine leaves in filament_self_index', () => {
    const out = finishU1Settings({ filament_self_index: ['1', '', '', ''], print_settings_id: 'x' }, machine, '0.4');
    expect(out.filament_self_index).toEqual(['1', '2', '3', '4']);
  });

  it('gives padded filament settings a value, because blanks crash the slicer', () => {
    const out = finishU1Settings({ print_settings_id: 'x', filament_is_high_temperature: ['0', '0', '', ''], filament_flush_temp: ['', '240', '', ''] }, machine, '0.4');
    expect(out.filament_is_high_temperature).toEqual(['0', '0', '0', '0']);
    expect(out.filament_flush_temp).toEqual(['240', '240', '240', '240']);
  });

  it('leaves a list with no value at all to the slicer', () => {
    const out = finishU1Settings({ print_settings_id: 'x', filament_is_high_temperature: ['', '', '', ''] }, machine, '0.4');
    expect(out).not.toHaveProperty('filament_is_high_temperature');
  });

  it('keeps blanks where they are valid', () => {
    const out = finishU1Settings({ print_settings_id: 'x', filament_notes: ['', ''], filament_start_gcode: ['; a', ''], default_filament_colour: ['', ''], filament_ids: ['GFA01', ''] }, machine, '0.4');
    expect(out.filament_notes).toEqual(['', '']);
    expect(out.filament_start_gcode).toEqual(['; a', '']);
    expect(out.default_filament_colour).toEqual(['', '']);
    expect(out.filament_ids).toEqual(['GFA01', '']);
  });

  it.each([
    ['Generic PLA', 'PLA', '0.4', 'Generic PLA'],
    ['Snapmaker PLA Basic @U1', 'PLA', '0.4', 'Snapmaker PLA Basic @U1'],
    ['Bambu PLA Matte @BBL P1S 0.4 nozzle', 'PLA', '0.4', 'Generic PLA'],
    ['Bambu PLA Matte @BBL P1S 0.4 nozzle', 'PLA', '0.6', 'Generic PLA @U1 0.6 nozzle'],
    ['Bambu PETG-CF @BBL X1C', 'PETG-CF', '0.4', 'Generic PETG-CF'],
    ['Bambu TPU-AMS @BBL X1C', 'TPU-AMS', '0.4', 'Generic TPU'],
    // The U1 has no preset for this material, so the name stays for the owner to see.
    ['Someone PEEK', 'PEEK', '0.4', 'Someone PEEK'],
    ['Bambu ASA @BBL X1C', 'ASA', '0.4', 'Generic ASA @U1 0.4 nozzle'],
  ])('%j (%s, %s mm) -> %j', (name, type, nozzle, expected) => expect(u1FilamentPreset(name, type, nozzle, machine.filaments)).toBe(expected));

  it('flattens uneven nozzle types to the standard nozzle of each filament', () => {
    const settings: Record<string, unknown> = {
      filament_settings_id: ['a', 'b'],
      filament_self_index: ['1', '1', '1', '2', '2'],
      filament_extruder_variant: ['Direct Drive High Flow', 'Direct Drive Standard', 'Direct Drive TPU High Flow', 'Direct Drive High Flow', 'Direct Drive TPU High Flow'],
      filament_flow_ratio: ['1', '2', '3', '4', '5'],
      filament_type: ['PLA', 'TPU'],
      printable_area: ['1', '2', '3', '4', '5'],
    };
    expect(flattenFilamentVariants(settings)).toBe(true);
    // The second filament has no standard entry, so it takes its first.
    expect(settings.filament_flow_ratio).toEqual(['2', '4']);
    expect(settings.filament_type).toEqual(['PLA', 'TPU']);
    expect(settings.printable_area).toEqual(['1', '2', '3', '4', '5']);
  });

  it('flattens the temperature lists too, which do not carry the filament_ prefix', () => {
    const settings: Record<string, unknown> = {
      filament_settings_id: ['a', 'b'],
      filament_self_index: ['1', '1', '2'],
      filament_extruder_variant: ['Direct Drive Standard', 'Direct Drive High Flow', 'Direct Drive Standard'],
      nozzle_temperature: ['220', '225', '240'],
      hot_plate_temp: ['55', '35'],
      nozzle_diameter: ['0.4', '0.4', '0.4'],
    };
    expect(flattenFilamentVariants(settings)).toBe(true);
    expect(settings.nozzle_temperature).toEqual(['220', '240']);
    expect(settings.hot_plate_temp).toEqual(['55', '35']);
    expect(settings.nozzle_diameter).toEqual(['0.4', '0.4', '0.4']);
  });

  it('leaves lists alone when they already have one entry per filament, or say nothing about owners', () => {
    expect(flattenFilamentVariants({ filament_settings_id: ['a'], filament_self_index: ['1'], filament_flow_ratio: ['1'] })).toBe(false);
    expect(flattenFilamentVariants({ filament_settings_id: ['a'], filament_flow_ratio: ['1', '2', '3'] })).toBe(false);
    expect(flattenFilamentVariants({ filament_settings_id: ['a', 'b'], filament_self_index: ['1', '1', '1'], filament_flow_ratio: ['1', '2', '3'] })).toBe(false);
  });

  it('brings layer heights within what the nozzle can print, and no further', () => {
    const limits = { print_settings_id: 'x', min_layer_height: ['0.04'], max_layer_height: ['0.14'] };
    const small = finishU1Settings({ ...limits, layer_height: '0.2', initial_layer_print_height: '0.25' }, machine, '0.2');
    expect(small).toMatchObject({ layer_height: '0.14', initial_layer_print_height: '0.14' });
    const fine = finishU1Settings({ ...limits, layer_height: '0.1', initial_layer_print_height: '0.12' }, machine, '0.2');
    expect(fine).toMatchObject({ layer_height: '0.1', initial_layer_print_height: '0.12' });
  });

  it('has presets for every nozzle the settings offer', () => {
    for (const nozzle of ['0.2', '0.4', '0.6', '0.8']) {
      expect(machine.nozzles[nozzle]!.gcode.machine_start_gcode, nozzle).toContain('PRINT_START');
      expect(machine.processes.some((name) => name.endsWith(`(${nozzle} nozzle)`)), nozzle).toBe(true);
    }
  });
});

describe('converting through our wrapper', () => {
  const engine = loadEngine();
  const run = async (input: Uint8Array, nozzle: string) => {
    (globalThis as unknown as { convertToU1: Convert }).convertToU1 = engine;
    const { data, report } = await convertForU1(input, nozzle, machine);
    return { settings: settingsOf(data), report, data };
  };

  it.each(['0.2', '0.4', '0.6', '0.8'])('sets the project up for a %s mm nozzle', async (nozzle) => {
    const { settings, report } = await run(bambuProject(), nozzle);
    expect(settings.printer_settings_id).toBe(`Snapmaker U1 (${nozzle} nozzle)`);
    expect(settings.nozzle_diameter).toEqual([nozzle, nozzle, nozzle, nozzle]);
    expect(String(settings.print_settings_id)).toContain(`(${nozzle} nozzle)`);
    expect(report.nozzle).toBe(nozzle);
  });

  it('says when a smaller nozzle lowered the layer height', async () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    entries[PROJECT_SETTINGS] = strToU8(JSON.stringify({ ...source, layer_height: '0.2', different_settings_to_system: ['layer_height', '', '', ''] }));
    const { settings, report } = await run(zipSync(entries), '0.2');
    expect(settings.layer_height).toBe('0.14');
    expect(report.layerClamped).toEqual({ from: '0.2', to: '0.14' });
  });

  it('uses the machine G-code of the installed Snapmaker Orca', async () => {
    const { settings } = await run(bambuProject(), '0.4');
    const gcode = machine.nozzles['0.4']!.gcode;
    for (const key of Object.keys(gcode)) expect(settings[key], key).toBe(gcode[key]);
    expect(String(settings.change_filament_gcode)).toContain('date: 20261003');
  });

  it('names a process Snapmaker Orca has', async () => {
    const { settings } = await run(bambuProject(), '0.4');
    expect(machine.processes).toContain(settings.print_settings_id);
  });

  it('keeps the creator\'s brim', async () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    entries[PROJECT_SETTINGS] = strToU8(JSON.stringify({ ...source, brim_type: 'outer_only', brim_width: '7', different_settings_to_system: ['brim_type;brim_width', '', '', ''] }));
    const { settings, report } = await run(zipSync(entries), '0.4');
    expect(settings.brim_type).toBe('outer_only');
    expect(settings.brim_width).toBe('7');
    expect(report.actions.map((a) => a.id)).not.toContain('force-brim-off');
  });

  it('writes a package without the empty folder entries', async () => {
    const { data } = await run(bambuProject(), '0.4');
    expect(Object.keys(unzipSync(data)).filter((name) => name.endsWith('/'))).toEqual([]);
  });

  /** PLA with three nozzle types and a generic TPU with two, as newer Bambu projects store them. */
  const variantProject = () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    entries[PROJECT_SETTINGS] = strToU8(
      JSON.stringify({
        ...source,
        filament_type: ['PLA', 'TPU'],
        filament_settings_id: ['Bambu PLA Matte @BBL P1S 0.4 nozzle', 'Generic TPU @BBL P1S'],
        filament_vendor: ['Bambu Lab', 'Generic'],
        filament_ids: ['GFA01', 'GFU99'],
        filament_start_gcode: ['M142 P1 R35 S40', ''],
        filament_end_gcode: ['M142 P1 R0 S0', ''],
        filament_self_index: ['1', '1', '1', '2', '2'],
        filament_extruder_variant: ['Direct Drive High Flow', 'Direct Drive Standard', 'Direct Drive TPU High Flow', 'Direct Drive Standard', 'Direct Drive High Flow'],
        filament_max_volumetric_speed: ['29', '22', '30', '3.2', '6'],
        filament_flow_ratio: ['0.9', '0.98', '0.8', '1.01', '1.02'],
      }),
    );
    return zipSync(entries);
  };

  it('keeps each filament\'s values when nozzle types are uneven, up to the U1 preset\'s flow limit', async () => {
    const { settings, report } = await run(variantProject(), '0.4');
    // The creator's 22 is above what Generic PLA allows on a U1; 3.2 is not.
    expect((settings.filament_max_volumetric_speed as string[]).slice(0, 2)).toEqual(['12', '3.2']);
    expect((settings.filament_flow_ratio as string[]).slice(0, 2)).toEqual(['0.98', '1.01']);
    expect(report.warnings).toEqual([]);
    expect(report.actions.map((a) => a.id)).toContain('limit-u1-flow');
    expect(u1ActionText({ id: 'limit-u1-flow', reason: 'ENGLISH' })).not.toBe('ENGLISH');
  });

  it('keeps a flow limit below the preset\'s, and says nothing about it', async () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    entries[PROJECT_SETTINGS] = strToU8(
      JSON.stringify({ ...source, filament_type: ['PLA', 'TPU'], filament_settings_id: ['Generic PLA @BBL P1S', 'Generic TPU @BBL P1S'], filament_max_volumetric_speed: ['10', '3'] }),
    );
    const { settings, report } = await run(zipSync(entries), '0.4');
    expect((settings.filament_max_volumetric_speed as string[]).slice(0, 2)).toEqual(['10', '3']);
    expect(report.actions.map((a) => a.id)).not.toContain('limit-u1-flow');
  });

  it('limits flow to the preset of a smaller nozzle', async () => {
    const { settings } = await run(variantProject(), '0.2');
    expect((settings.filament_max_volumetric_speed as string[])[0]).toBe('1.6');
  });

  /** The temperatures and cooling of a TPU next to a PLA, stored per nozzle type where Bambu does. */
  const materialProject = (type: string, name: string) => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    entries[PROJECT_SETTINGS] = strToU8(
      JSON.stringify({
        ...source,
        filament_type: ['PLA', type],
        filament_settings_id: ['Bambu PLA Matte @BBL P1S 0.4 nozzle', name],
        filament_self_index: ['1', '1', '2'],
        filament_extruder_variant: ['Direct Drive Standard', 'Direct Drive High Flow', 'Direct Drive Standard'],
        nozzle_temperature: ['220', '225', '240'],
        nozzle_temperature_initial_layer: ['221', '226', '241'],
        hot_plate_temp: ['55', '35'],
        textured_plate_temp: ['56', '36'],
        fan_max_speed: ['90', '40'],
        slow_down_layer_time: ['4', '8'],
        pressure_advance: ['0.99', '0.98'],
      }),
    );
    return zipSync(entries);
  };

  it('keeps the creator\'s temperatures and cooling, which the engine replaces with a PLA template', async () => {
    const { settings } = await run(materialProject('TPU', 'Generic TPU'), '0.4');
    const firstTwo = (key: string) => (settings[key] as string[]).slice(0, 2);
    expect(firstTwo('nozzle_temperature')).toEqual(['220', '240']);
    expect(firstTwo('nozzle_temperature_initial_layer')).toEqual(['221', '241']);
    expect(firstTwo('hot_plate_temp')).toEqual(['55', '35']);
    expect(firstTwo('textured_plate_temp')).toEqual(['56', '36']);
    expect(firstTwo('fan_max_speed')).toEqual(['90', '40']);
    expect(firstTwo('slow_down_layer_time')).toEqual(['4', '8']);
  });

  it('leaves pressure advance to the U1, because it is tuned to the hotend', async () => {
    const { settings } = await run(materialProject('TPU', 'Generic TPU'), '0.4');
    expect(settings.pressure_advance).not.toContain('0.99');
    expect(settings.pressure_advance).not.toContain('0.98');
  });

  it('lists the kept values as changes, or the slicer\'s window replaces them with the preset\'s', async () => {
    const { settings } = await run(materialProject('TPU', 'Generic TPU'), '0.4');
    const diff = settings.different_settings_to_system as string[];
    for (const slot of [1, 2]) {
      const keys = diff[slot]!.split(';');
      for (const key of ['nozzle_temperature', 'hot_plate_temp', 'fan_max_speed']) expect(keys, `${slot} ${key}`).toContain(key);
      expect(keys).not.toContain('pressure_advance');
      expect(keys).not.toContain('filament_settings_id');
    }
  });

  it('never lists filament G-code as a change, which is what makes the slicer warn', async () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    entries[PROJECT_SETTINGS] = strToU8(
      JSON.stringify({
        ...source,
        filament_type: ['PLA', 'PETG'],
        // Names the U1 has too, so these slots are not renamed; the G-code is still another printer's.
        filament_settings_id: ['Generic PLA', 'Generic PETG'],
        filament_start_gcode: ['M142 P1 R35 S40', 'M142 P2'],
        filament_end_gcode: ['M142 P1 R0 S0', ''],
        filament_flow_ratio: ['0.9', '0.9'],
        different_settings_to_system: ['', 'filament_flow_ratio;filament_start_gcode;filament_end_gcode', 'filament_start_gcode', ''],
      }),
    );
    const { settings } = await run(zipSync(entries), '0.4');
    expect(JSON.stringify([settings.filament_start_gcode, settings.filament_end_gcode])).not.toContain('M142');
    const diff = settings.different_settings_to_system as string[];
    expect(diff.slice(0, 5).join(';')).not.toMatch(/filament_(start|end)_gcode/);
    expect(diff[1]!.split(';')).toContain('filament_flow_ratio');
  });

  it('gives a project with more filaments than toolheads a value for every filament', async () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    const five = (value: string) => Array.from({ length: 5 }, () => value);
    entries[PROJECT_SETTINGS] = strToU8(
      JSON.stringify({
        ...source,
        filament_colour: five('#111111'),
        filament_type: five('PETG'),
        filament_settings_id: five('Bambu PETG Basic @BBL X1C'),
        nozzle_temperature: ['251', '252', '253', '254', '255'],
        different_settings_to_system: Array.from({ length: 7 }, () => ''),
      }),
    );
    const { settings } = await run(zipSync(entries), '0.4');
    expect(settings.nozzle_temperature).toEqual(['251', '252', '253', '254', '255']);
  });

  it('moves filaments to U1 presets, without the other printer\'s G-code', async () => {
    const { settings, report } = await run(variantProject(), '0.4');
    const names = settings.filament_settings_id as string[];
    expect(names.slice(0, 2)).toEqual(['Generic PLA', 'Generic TPU']);
    for (const name of names) expect(machine.filaments, name).toContain(name);
    expect(JSON.stringify([settings.filament_start_gcode, settings.filament_end_gcode])).not.toContain('M142');
    expect((settings.filament_ids as string[]).slice(0, 2)).toEqual(['', '']);
    expect((settings.different_settings_to_system as string[])[1]).not.toMatch(/filament_settings_id|filament_vendor|_gcode/);
    expect(report.filaments.map((f) => f.preset)).toEqual(['Generic TPU']);
    expect(report.actions.map((a) => a.id)).toContain('use-u1-filament-preset');
    expect(u1ActionText({ id: 'use-u1-filament-preset', reason: 'ENGLISH' })).not.toBe('ENGLISH');
  });

  it('names the preset made for a smaller nozzle', async () => {
    const { settings } = await run(variantProject(), '0.2');
    const names = settings.filament_settings_id as string[];
    expect(names[0]).toBe('Generic PLA @U1 0.2 nozzle');
    for (const name of names) expect(machine.filaments, name).toContain(name);
  });

  it('warns when the flow limit is lost anyway', async () => {
    const entries = unzipSync(bambuProject());
    const source = JSON.parse(strFromU8(entries[PROJECT_SETTINGS]!)) as Record<string, unknown>;
    // A length that says nothing about which filament owns which entry.
    entries[PROJECT_SETTINGS] = strToU8(JSON.stringify({ ...source, filament_max_volumetric_speed: ['1', '2', '3', '4', '5'] }));
    const { settings, report } = await run(zipSync(entries), '0.4');
    expect(settings).not.toHaveProperty('filament_max_volumetric_speed');
    expect(report.warnings).toEqual([U1_FLOW_LIMIT_LOST]);
    expect(u1WarningText(U1_FLOW_LIMIT_LOST)).not.toBe(U1_FLOW_LIMIT_LOST);
  });

  it('explains a failure in its own words and keeps the code', async () => {
    (globalThis as unknown as { convertToU1: Convert }).convertToU1 = engine;
    await expect(convertForU1(strToU8('not a zip'), '0.4', machine)).rejects.toMatchObject({ message: t('u1.error.load-source-zip'), code: 'U1-ZIP-001' });
  });
});

describe('the engine in the interface language', () => {
  const vendorText = ['u1_compatibility.js', 'u1_3mf_metadata.js'].map((file) => readFileSync(join(vendor, file), 'utf8')).join('\n');

  it('has wording for every adjustment the engine makes when run our way', () => {
    const ids = [...vendorText.matchAll(/\bid: '([a-z-]+)'/g)].map((m) => m[1]!).filter((id) => id !== 'force-brim-off');
    expect(ids.length).toBeGreaterThan(2);
    for (const id of ids) expect(u1ActionText({ id, reason: 'ENGLISH' }), id).not.toBe('ENGLISH');
  });

  it('recognises the warnings, numbers included', () => {
    expect(u1WarningText('Multi-plate positioning skipped 3 plates containing 5 model instances because')).toContain('3');
    expect(u1WarningText('Multi-plate positioning was skipped because 3D/3dmodel.model is missing.')).not.toContain('Multi-plate');
    expect(u1WarningText('Something new from upstream')).toBe('Something new from upstream');
  });

  it('has a Thai version of every string', () => {
    const source = readFileSync(join(root, 'src/extension/i18n.ts'), 'utf8');
    const thaiStart = source.indexOf('const THAI');
    expect(thaiStart).toBeGreaterThan(0);
    const keys = [...source.slice(0, thaiStart).matchAll(/^ {2}'((?:report\.u1|u1\.|options\.u1)[^']*)':/gm)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(15);
    for (const key of keys) {
      const line = source.slice(thaiStart).match(new RegExp(`'${key.replace(/\./g, '\\.')}':\\s*'([^']*)'`));
      expect(line?.[1], key).toMatch(/[฀-๿]/);
    }
  });
});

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

  // No engine is loaded in this scope, so reaching it would fail these tests.
  it('comes back byte for byte, without the engine', async () => {
    (globalThis as unknown as { convertToU1?: Convert }).convertToU1 = undefined;
    const input = project('Snapmaker U1');
    const { data, report } = await convertForU1(input, '0.4', machine);
    expect(data).toBe(input);
    expect(report.unchanged).toBe(true);
    expect(report.targetProcess).toBe('0.20mm Standard @Snapmaker U1 (0.4 nozzle)');
    expect(report.filaments.map((f) => f.colour)).toEqual(['#123456', '#654321']);
  });

  it('says so when the settings name another nozzle', async () => {
    const { report } = await convertForU1(project('Snapmaker U1'), '0.6', machine);
    expect(report.nozzle).toBe('0.4');
    expect(report.otherNozzle).toBe('0.6');
  });

  it('does not catch a project for any other printer', async () => {
    (globalThis as unknown as { convertToU1?: Convert }).convertToU1 = undefined;
    await expect(convertForU1(project('Bambu Lab X1 Carbon'), '0.4', machine)).rejects.toThrow();
  });

  it('leaves an unreadable file for the engine to report', async () => {
    (globalThis as unknown as { convertToU1?: Convert }).convertToU1 = undefined;
    await expect(convertForU1(strToU8('not a zip'), '0.4', machine)).rejects.toThrow();
  });
});

describe('how the extension loads the engine', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'src/extension/manifest.json'), 'utf8')) as {
    content_scripts: { js: string[] }[];
    web_accessible_resources: { resources: string[] }[];
  };

  it('runs it before the page script and can reach its profiles', () => {
    const scripts = manifest.content_scripts.find((entry) => entry.js.includes('content.js'))!.js;
    expect(scripts).toContain('u1-engine.js');
    expect(scripts.indexOf('u1-engine.js')).toBeLessThan(scripts.indexOf('content.js'));
    expect(manifest.web_accessible_resources[0]!.resources).toContain('assets/profiles/*.json');
    const options = readFileSync(join(root, 'src/extension/options.html'), 'utf8');
    expect(options).toContain('u1-engine.js');
    expect(options.indexOf('u1-engine.js')).toBeLessThan(options.indexOf('options.js'));
  });

  it('has every engine file it lists', () => {
    for (const file of engineFiles) expect(existsSync(join(vendor, file)), file).toBe(true);
  });
});

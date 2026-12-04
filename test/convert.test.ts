import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  ConversionError,
  analyze as analyzeFor,
  catalog,
  convert as convertFor,
  first,
  outputFileName,
  type Config,
  type ConvertOptions,
  type Message,
  type PrinterBundle,
} from '../src/core/convert';

const loadPrinter = (id: string) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'src', 'assets', 'printers', `${id}.json`), 'utf8')) as PrinterBundle;

// Most tests are about the conversion itself and use the printer the template came from.
const i7 = loadPrinter('sparkx-i7');
const convert = (input: Uint8Array, options?: ConvertOptions) => convertFor(input, i7, options);
const analyze = (input: Uint8Array, options?: ConvertOptions) => analyzeFor(input, i7, options);

const samples = join(__dirname, '..', '3mf-files');
const sample = (path: string) => new Uint8Array(readFileSync(join(samples, path)));
const unpack = (data: Uint8Array) => unzipSync(data);
const text = (messages: Message[]) => messages.map((m) => m.text).join('\n');
const settingsOf = (data: Uint8Array) => JSON.parse(strFromU8(unpack(data)['Metadata/project_settings.config']!)) as Config;
const textOf = (data: Uint8Array, name: string) => strFromU8(unpack(data)[name]!);
const buildItems = (data: Uint8Array) =>
  [...textOf(data, '3D/3dmodel.model').matchAll(/<item[^>]*transform="([^"]+)"/g)].map((m) => m[1]!.split(' ').slice(9, 11).map(Number));

// --- a self-contained project: six objects, each printed with its own filament ---

const COLOURS = ['#FF0000', '#FE0000', '#00FF00', '#0000FF', '#FFFFFF', '#FAFAFAFF'];

/** With `onePlateEach`, every object sits on a plate of its own instead of being unplaced. */
/** `size` is the width, depth and height in mm of the one part that has a mesh. */
function syntheticProject(overrides: Config = {}, onePlateEach = false, size: [number, number, number] = [20, 20, 20]): Uint8Array {
  const [sx, sy, sz] = size;
  const vertices = `<vertices><vertex x="${-sx / 2}" y="${-sy / 2}" z="0"/><vertex x="${sx / 2}" y="${sy / 2}" z="${sz}"/></vertices>`;
  const count = COLOURS.length;
  const settings: Config = {
    printer_settings_id: 'Bambu Lab P1S 0.4 nozzle',
    print_settings_id: '0.20mm Standard @BBL X1C',
    layer_height: '0.2',
    nozzle_diameter: ['0.4'],
    printable_area: ['0x0', '256x0', '256x256', '0x256'],
    printable_height: '250',
    curr_bed_type: 'Textured PEI Plate',
    filament_settings_id: COLOURS.map(() => 'Bambu PLA Basic @BBL X1C'),
    filament_type: COLOURS.map(() => 'PLA'),
    filament_colour: COLOURS,
    // Row-major "from -> to" volumes; from i to j is 100 + 10*i + j.
    flush_volumes_matrix: Array.from({ length: count * count }, (_, n) => {
      const [from, to] = [Math.floor(n / count), n % count];
      return from === to ? '0' : String(100 + 10 * from + to);
    }),
    different_settings_to_system: ['outer_wall_speed;wall_loops', ...COLOURS.map(() => ''), ''],
    wall_loops: '5',
    outer_wall_speed: ['999'],
    ...overrides,
  };
  const objects = COLOURS.map((_, i) => `  <object id="${i + 1}">\n    <metadata key="extruder" value="${i + 1}"/>\n  </object>`).join('\n');
  const ownPlates = COLOURS.map(
    (_, i) => `  <plate>\n    <metadata key="plater_id" value="${i + 2}"/>\n    <model_instance>\n      <metadata key="object_id" value="${i + 1}"/>\n    </model_instance>\n  </plate>`,
  ).join('\n');
  const modelSettings = `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${objects}\n${onePlateEach ? ownPlates : ''}\n  <plate>\n    <metadata key="plater_id" value="1"/>\n    <metadata key="filament_maps" value="1 1 1 1 1 1"/>\n    <metadata key="gcode_file" value="Metadata/plate_1.gcode"/>\n  </plate>\n</config>\n`;
  // One triangle painted with filaments 2 and 6 ("3C" is filament 6).
  const model = `<?xml version="1.0" encoding="UTF-8"?>\n<model>\n <metadata name="Application">BambuStudio-02.00.00.00</metadata>\n <resources><object id="1"><mesh>${vertices}<triangles><triangle v1="0" v2="1" v3="2" paint_color="3C81"/></triangles></mesh></object></resources>\n <build>\n  <item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 120 5" printable="1"/>\n </build>\n</model>\n`;
  return zipSync({
    'Metadata/project_settings.config': strToU8(JSON.stringify(settings)),
    'Metadata/model_settings.config': strToU8(modelSettings),
    'Metadata/plate_1.gcode': strToU8('; bambu gcode'),
    '3D/3dmodel.model': strToU8(model),
    '[Content_Types].xml': strToU8('<Types/>'),
  });
}

describe('input validation', () => {
  it('rejects files that are not zip archives', () => {
    expect(() => convert(strToU8('hello'))).toThrowError(expect.objectContaining({ code: 'NOT_3MF' }));
  });

  it('rejects archives without a print profile', () => {
    const empty = zipSync({ '3D/3dmodel.model': strToU8('<model/>') });
    expect(() => convert(empty)).toThrowError(expect.objectContaining({ code: 'NO_PROJECT_SETTINGS' }));
  });
});

describe('a project using more filaments than the CFS Lite holds', () => {
  it('is flagged by analyze so the UI can ask first', () => {
    const analysis = analyze(syntheticProject());
    expect(analysis.usedCount).toBe(6);
    expect(analysis.needsOverflowDecision).toBe(true);
  });

  it('stops by default and proposes which filaments to merge', () => {
    let error: unknown;
    try {
      convert(syntheticProject());
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ConversionError);
    const { code, details } = error as ConversionError;
    expect(code).toBe('TOO_MANY_FILAMENTS');
    expect((details as { suggestedMerges: unknown }).suggestedMerges).toEqual([
      { from: 2, into: 1 },
      { from: 6, into: 5 },
    ]);
  });

  it('merges the closest colours when asked to', () => {
    const { data, report } = convert(syntheticProject(), { overflow: 'merge' });
    const settings = settingsOf(data);

    expect(settings.filament_colour).toEqual(['#FF0000', '#00FF00', '#0000FF', '#FFFFFF']);
    expect(report.filaments.slotMap).toEqual({ 1: 1, 2: 1, 3: 2, 4: 3, 5: 4, 6: 4 });
    expect(text(report.warnings)).toMatch(/Merged filaments/);

    // Objects and painting point at the renumbered slots.
    const extruders = [...textOf(data, 'Metadata/model_settings.config').matchAll(/key="extruder" value="(\d+)"/g)].map((m) => m[1]);
    expect(extruders).toEqual(['1', '1', '2', '3', '4', '4']);
    expect(textOf(data, '3D/3dmodel.model')).toContain('paint_color="1C41"');

    // Purge volumes follow the filaments that were kept (source slots 1, 3, 4, 5).
    expect(settings.flush_volumes_matrix).toEqual([
      '0', '102', '103', '104',
      '120', '0', '123', '124',
      '130', '132', '0', '134',
      '140', '142', '143', '0',
    ]);
    expect(settings.flush_volumes_vector).toHaveLength(8);
  });

  it('can keep every filament and warn instead', () => {
    const { data, report } = convert(syntheticProject(), { overflow: 'keep' });
    expect(settingsOf(data).filament_colour).toHaveLength(6);
    expect(text(report.warnings)).toMatch(/more than the 4 filament slots/);
  });
});

describe('many filaments spread over plates that each fit the CFS Lite', () => {
  // Painting in the root model counts on every plate: the object's own filament plus 2 and 6.
  const project = syntheticProject({}, true);

  it('needs no decision and keeps every filament', () => {
    const analysis = analyze(project);
    expect(analysis).toMatchObject({ usedCount: 6, maxPerPlate: 3, needsOverflowDecision: false });

    const { data, report } = convert(project);
    expect(settingsOf(data).filament_colour).toHaveLength(6);
    expect(report.filaments.merges).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(text(report.notes)).toMatch(/no plate uses more than 3/);
  });

  it('still asks when told to count the whole project', () => {
    expect(analyze(project, { countPerPlate: false }).needsOverflowDecision).toBe(true);
    expect(() => convert(project, { countPerPlate: false })).toThrowError(expect.objectContaining({ code: 'TOO_MANY_FILAMENTS' }));
  });
});

describe('filaments chosen by height instead of by object', () => {
  const LAYERS = 'Metadata/custom_gcode_per_layer.xml';
  const RANGES = 'Metadata/layer_config_ranges.xml';
  const RGB = ['#FF0000', '#00FF00', '#0000FF'];

  /** Three filaments declared, one object printed with filament 2, plus the given files. */
  function heightProject(files: Record<string, string>): Uint8Array {
    const settings: Config = {
      printer_settings_id: 'Bambu Lab P1S 0.4 nozzle',
      print_settings_id: '0.20mm Standard @BBL X1C',
      layer_height: '0.2',
      nozzle_diameter: ['0.4'],
      printable_area: ['0x0', '256x0', '256x256', '0x256'],
      printable_height: '250',
      filament_settings_id: RGB.map(() => 'Bambu PLA Basic @BBL X1C'),
      filament_type: RGB.map(() => 'PLA'),
      filament_colour: RGB,
    };
    const modelSettings = `<config>\n  <object id="1">\n    <metadata key="extruder" value="2"/>\n  </object>\n  <plate>\n    <metadata key="plater_id" value="1"/>\n    <model_instance>\n      <metadata key="object_id" value="1"/>\n    </model_instance>\n  </plate>\n</config>\n`;
    const model = '<model>\n <resources><object id="1"><mesh><vertices><vertex x="-10" y="-10" z="0"/><vertex x="10" y="10" z="20"/></vertices></mesh></object></resources>\n <build>\n  <item objectid="1" transform="1 0 0 0 1 0 0 0 1 128 128 0"/>\n </build>\n</model>\n';
    const encoded = Object.fromEntries(Object.entries(files).map(([name, content]) => [name, strToU8(content)]));
    return zipSync({
      'Metadata/project_settings.config': strToU8(JSON.stringify(settings)),
      'Metadata/model_settings.config': strToU8(modelSettings),
      '3D/3dmodel.model': strToU8(model),
      ...encoded,
    });
  }

  const layer = (type: number, extruder: number, color: string) => `<layer top_z="5" type="${type}" extruder="${extruder}" color="${color}" extra="" gcode=""/>`;
  const layersOn = (plate: number, ...layers: string[]) =>
    `<custom_gcodes_per_layer>\n<plate>\n<plate_info id="${plate}"/>\n${layers.join('\n')}\n<mode value="MultiAsSingle"/>\n</plate>\n</custom_gcodes_per_layer>\n`;
  const withFile = (project: Uint8Array, name: string, content: string) => zipSync({ ...unzipSync(project), [name]: strToU8(content) });

  it('keeps a filament that only a height change uses, and renumbers the change', () => {
    const project = heightProject({ [LAYERS]: layersOn(1, layer(2, 3, '#0000FF')) });
    expect(analyze(project).usedCount).toBe(2);

    const { data } = convert(project);
    expect(settingsOf(data).filament_colour).toEqual(['#00FF00', '#0000FF']);
    expect(textOf(data, LAYERS)).toContain('type="2" extruder="2" color="#0000FF"');
    expect(textOf(data, 'Metadata/model_settings.config')).toContain('key="extruder" value="1"');
  });

  it('points a height change at the filament it was merged into, with that colour', () => {
    const project = withFile(syntheticProject(), LAYERS, layersOn(1, layer(2, 2, '#FE0000')));
    const { data } = convert(project, { overflow: 'merge' });
    expect(textOf(data, LAYERS)).toContain('type="2" extruder="1" color="#FF0000"');
  });

  it('does not keep a filament for a pause, but leaves the pause on a filament that exists', () => {
    const { data } = convert(heightProject({ [LAYERS]: layersOn(1, layer(1, 3, '#0000FF')) }));
    expect(settingsOf(data).filament_colour).toEqual(['#00FF00']);
    expect(textOf(data, LAYERS)).toContain('type="1" extruder="1" color="#0000FF"');
  });

  it('counts height changes on the plate they happen on', () => {
    const changes = [3, 4, 5].map((slot) => layer(2, slot, COLOURS[slot - 1]!));
    const onPlate = withFile(syntheticProject({}, true), LAYERS, layersOn(2, ...changes));
    // Plate 2 holds object 1: its own filament, painted 2 and 6, and the three changes.
    expect(analyze(onPlate)).toMatchObject({ maxPerPlate: 6, needsOverflowDecision: true });

    const elsewhere = withFile(syntheticProject({}, true), LAYERS, layersOn(99, ...changes));
    expect(analyze(elsewhere)).toMatchObject({ maxPerPlate: 3, needsOverflowDecision: false });
  });

  it('keeps and renumbers a filament that a height range uses', () => {
    const ranges = '<objects>\n <object id="1">\n  <range min_z="0" max_z="5">\n   <option opt_key="extruder">3</option>\n   <option opt_key="layer_height">0.2</option>\n  </range>\n </object>\n</objects>\n';
    const { data } = convert(heightProject({ [RANGES]: ranges }));
    expect(settingsOf(data).filament_colour).toEqual(['#00FF00', '#0000FF']);
    expect(textOf(data, RANGES)).toContain('<option opt_key="extruder">2</option>');
    expect(textOf(data, RANGES)).toContain('<option opt_key="layer_height">0.2</option>');
  });

  it('leaves a height range that inherits the filament of its object', () => {
    const ranges = '<objects><object id="1"><range min_z="0" max_z="5"><option opt_key="extruder">0</option></range></object></objects>';
    const { data } = convert(heightProject({ [RANGES]: ranges }));
    expect(settingsOf(data).filament_colour).toEqual(['#00FF00']);
    expect(textOf(data, RANGES)).toContain('<option opt_key="extruder">0</option>');
  });
});

describe('a converted project', () => {
  const { data, report } = convert(syntheticProject(), { overflow: 'merge', now: new Date('2026-01-02T03:04:05Z') });
  const settings = settingsOf(data);

  it('is marked as a Creality Print project so it loads without the import dialog', () => {
    expect(textOf(data, '3D/3dmodel.model')).toContain('<metadata name="Application">Creality_Print V');
    expect(textOf(data, 'Metadata/creality.config')).toContain('<metadata key="CreationDate" value="2026-01-02"/>');
    expect(textOf(data, 'Metadata/slice_info.config')).toContain('X-CX-Client-Type');
    expect(Object.keys(unpack(data))[0]).toBe('[Content_Types].xml');
  });

  it('targets the SPARKX i7 presets', () => {
    expect(settings.printer_settings_id).toBe('SPARKX i7 0.4 nozzle');
    expect(settings.print_settings_id).toBe('0.20mm Standard @SPARKX i7 0.4 nozzle');
    expect(settings.printable_area).toEqual(['0x0', '260x0', '260x260', '0x260']);
    expect(settings.filament_settings_id).toEqual(Array(4).fill('Generic PLA @SPARKX i7 0.4 nozzle'));
    expect(settings.nozzle_temperature).toHaveLength(4);
  });

  it('re-applies what the creator changed, without exceeding the i7 preset speeds', () => {
    expect(settings.wall_loops).toBe('5');
    expect(Number((settings.outer_wall_speed as string[])[0])).toBeLessThan(999);
    expect(report.applied.map((a) => a.key)).toContain('wall_loops');
    expect((settings.different_settings_to_system as string[])[0]).toContain('wall_loops');
    expect(settings.different_settings_to_system).toHaveLength(4 + 2);
  });

  it('drops slice results and per-plate data made for the Bambu printer', () => {
    expect(Object.keys(unpack(data))).not.toContain('Metadata/plate_1.gcode');
    expect(report.removedEntries).toEqual(['Metadata/plate_1.gcode']);
    const modelSettings = textOf(data, 'Metadata/model_settings.config');
    expect(modelSettings).not.toMatch(/filament_maps|gcode_file/);
    expect(modelSettings).toContain('plater_id');
  });

  it('keeps the object where the creator put it, relative to the plate centre', () => {
    // 256 mm bed centre is 128; the i7's is 130.
    expect(buildItems(data)).toEqual([[102, 122]]);
  });
});

describe('process preset selection', () => {
  it('uses the preset with the same layer height and profile name', () => {
    const { report } = convert(syntheticProject({ print_settings_id: '0.12mm Fine @BBL X1C', layer_height: '0.12' }), { overflow: 'keep' });
    expect(report.target.process).toBe('0.12mm Fine @SPARKX i7 0.4 nozzle');
  });

  it('falls back to the standard preset of that layer height', () => {
    const { report } = convert(syntheticProject({ print_settings_id: '0.16mm Optimal @BBL X1C', layer_height: '0.16' }), { overflow: 'keep' });
    expect(report.target.process).toBe('0.16mm Standard @SPARKX i7 0.4 nozzle');
  });

  it('keeps an in-between layer height on the nearest preset', () => {
    const { data, report } = convert(syntheticProject({ layer_height: '0.18' }), { overflow: 'keep' });
    expect(report.target.process).toMatch(/^0\.(16|20)mm Standard @SPARKX i7 0\.4 nozzle$/);
    expect(settingsOf(data).layer_height).toBe('0.18');
  });

  it('clamps a layer height the nozzle cannot print', () => {
    const { data, report } = convert(syntheticProject({ layer_height: '0.4' }), { overflow: 'keep' });
    expect(settingsOf(data).layer_height).toBe('0.32');
    expect(text(report.warnings)).toMatch(/Layer height changed from 0.4 to 0.32/);
  });
});

describe('outputFileName', () => {
  it.each([
    ['Monitor+Riser.3mf', 'Monitor+Riser-i7.3mf'],
    ['a/b:c?.3MF', 'a_b_c_-i7.3mf'],
    ['', 'project-i7.3mf'],
  ])('%j -> %j', (input, expected) => expect(outputFileName(input, 'i7')).toBe(expected));
});

describe.each(catalog.printers)('converting for the $name', (info) => {
  const printer = loadPrinter(info.id);
  const { data, report } = convertFor(syntheticProject(), printer, { overflow: 'keep' });
  const settings = settingsOf(data);
  const machineName = printer.nozzles['0.4']!;
  const machine = printer.machines[machineName]!;

  it('selects that printer and its bed', () => {
    expect(settings.printer_settings_id).toBe(machineName);
    expect(settings.printer_model).toBe(printer.printerModel);
    expect(settings.printable_area).toEqual(machine.printable_area);
    expect(settings.printable_height).toBe(machine.printable_height);
    expect(settings.curr_bed_type).toBe(printer.defaultBedType);
  });

  it('uses only presets that printer has', () => {
    expect(printer.processes).toHaveProperty([report.target.process]);
    expect(printer.processes[report.target.process]!.compatible_printers).toContain(machineName);
    for (const name of settings.filament_settings_id as string[]) expect(printer.filaments).toHaveProperty([name]);
  });

  it("takes machine settings from the printer, never from the template's printer", () => {
    for (const [key, value] of Object.entries(machine)) {
      if (key in settings && key !== 'name' && key !== 'printer_settings_id') expect(settings[key], key).toEqual(value);
    }
    for (const key of catalog.referenceKeys.machine) {
      if (!(key in machine)) expect(settings, key).not.toHaveProperty([key]);
    }
  });

  it('centres the plate on that bed', () => {
    const [width, depth] = (machine.printable_area as string[])[2]!.split('x').map(Number);
    // The source object sat 28 mm left of and 8 mm in front of the 256 mm bed's centre.
    expect(buildItems(data)).toEqual([[width! / 2 - 28, depth! / 2 - 8]]);
  });

  it('offers a file name that says which printer it is for', () => {
    expect(outputFileName('Cat.3mf', printer.suffix)).toBe(`Cat-${printer.suffix}.3mf`);
  });
});

describe('size warnings come from the parts, not from the source printer', () => {
  const keep = { overflow: 'keep' } as const;
  const k2se = loadPrinter('k2-se');

  it('says nothing when a small part goes to a smaller, shorter printer', () => {
    // The synthetic source is 256 x 256 x 250 mm; the K2 SE is 220 x 215 x 245 mm.
    expect(text(convertFor(syntheticProject(), k2se, keep).report.warnings)).not.toMatch(/tall|bed/i);
  });

  it('warns when a part is taller than the printer', () => {
    // The part sits 5 mm up, so 250 mm of mesh tops out at 255 mm.
    const tall = syntheticProject({}, false, [20, 20, 250]);
    expect(text(convertFor(tall, k2se, keep).report.warnings)).toMatch(/A part is 255 mm tall, but the K2 SE prints up to 245 mm/);
    expect(text(convert(tall, keep).report.warnings)).not.toMatch(/tall/);
  });

  it('warns when a part reaches beyond the bed', () => {
    // 200 mm wide and 28 mm left of the plate centre: it reaches 128 mm, inside the i7's 130.
    const wide = syntheticProject({}, false, [200, 20, 20]);
    expect(text(convertFor(wide, k2se, keep).report.warnings)).toMatch(/1 part\(s\) reach beyond the K2 SE bed \(220 x 215 mm\)/);
    expect(text(convert(wide, keep).report.warnings)).not.toMatch(/bed/);
  });

  it('counts a part that only fits because of where it sat on the source plate', () => {
    // 150 mm wide, but placed 28 mm left of the plate centre: it reaches 103 mm, the K2 SE allows 110.
    expect(text(convertFor(syntheticProject({}, false, [150, 20, 20]), k2se, keep).report.warnings)).not.toMatch(/bed/);
    // 170 mm wide reaches 113 mm from the centre, although 170 < 220.
    expect(text(convertFor(syntheticProject({}, false, [170, 20, 20]), k2se, keep).report.warnings)).toMatch(/reach beyond/);
  });

  it('falls back to comparing printers when the parts cannot be measured', () => {
    const blank = zipSync({
      'Metadata/project_settings.config': strToU8(
        JSON.stringify({ printable_area: ['0x0', '256x0', '256x256', '0x256'], printable_height: '250', layer_height: '0.2', filament_colour: ['#FFFFFF'] }),
      ),
      '3D/3dmodel.model': strToU8('<model><build><item objectid="1" transform="1 0 0 0 1 0 0 0 1 100 100 0"/></build></model>'),
    });
    const warnings = text(convertFor(blank, k2se, keep).report.warnings);
    expect(warnings).toMatch(/source bed \(256 x 256 mm\) is larger/);
    expect(warnings).toMatch(/source printer is taller/);
  });
});

describe('nozzle selection', () => {
  it('falls back to a nozzle the printer has presets for, and says so', () => {
    const { data, report } = convertFor(syntheticProject(), loadPrinter('k2-se'), { nozzle: '0.8', overflow: 'keep' });
    expect(settingsOf(data).printer_settings_id).toBe('Creality K2 SE 0.4 nozzle');
    expect(text(report.warnings)).toMatch(/no 0.8 mm nozzle preset/);
  });

  it('selects the build plate the user chose, without remarking on it', () => {
    const { data, report } = convertFor(syntheticProject(), loadPrinter('k3'), { bedType: 'High Temp Plate', overflow: 'keep' });
    expect(settingsOf(data).curr_bed_type).toBe('High Temp Plate');
    expect(text(report.warnings)).not.toMatch(/Build plate/);
  });

  it('honours a larger slot count', () => {
    expect(analyzeFor(syntheticProject(), loadPrinter('k2-plus'), { slots: 8 }).needsOverflowDecision).toBe(false);
    expect(convertFor(syntheticProject(), loadPrinter('k2-plus'), { slots: 8 }).report.filaments.target).toHaveLength(6);
  });
});

// --- real MakerWorld downloads, compared with what Creality Print 7.3 makes of them ---

describe.skipIf(!existsSync(join(samples, 'makerworld')))('MakerWorld samples', () => {
  // Deliberate differences from Creality Print's own import: it moves the prime tower, it writes
  // this one percentage with a "%" the preset file does not have, and since 7.3.3 it rounds the
  // i7's extruder step (0.001315625 in the preset) to six digits when it saves.
  const EXPECTED_DIFFERENCES = ['wipe_tower_x', 'wipe_tower_y', 'filament_retract_before_wipe', 'e_step_dist'];

  it.each(['Display+Stand+Backing+V1', 'HexShelf'])('%s matches the settings Creality Print produces', (name) => {
    const ours = settingsOf(convert(sample(`makerworld/${name}.3mf`), { filamentFamily: 'hyper' }).data);
    const theirs = settingsOf(sample(`makerworld-to-i7/${name}/${name}.3mf`));
    const differing = Object.keys({ ...ours, ...theirs }).filter((key) => JSON.stringify(ours[key]) !== JSON.stringify(theirs[key]));
    expect(differing.filter((key) => !EXPECTED_DIFFERENCES.includes(key))).toEqual([]);
  });

  it('puts every plate of an 11-plate A1 mini project on the i7 plate grid', () => {
    const { data, report } = convert(sample('makerworld/HexShelf.3mf'));
    const theirs = buildItems(sample('makerworld-to-i7/HexShelf/HexShelf.3mf'));
    const ours = buildItems(data);
    expect(report.plates).toEqual({ count: 11, itemsMoved: 11 });
    ours.forEach(([x, y], i) => {
      // Creality Print centres each plate; we keep the creator's offset, never more than a bed away.
      expect(Math.abs(x! - theirs[i]![0]!)).toBeLessThan(90);
      expect(y).toBeCloseTo(theirs[i]![1]!, 3);
    });
    expect(settingsOf(data).curr_bed_type).toBe('Textured PEI Plate');
    expect(text(report.warnings)).toMatch(/Supertack Plate/);
  });

  it('drops filaments the project declares but never prints with', () => {
    const riser = convert(sample('makerworld/Monitor+Riser.3mf'));
    expect(riser.report.filaments.source).toHaveLength(4);
    expect(riser.report.filaments.target.map((f) => f.preset)).toEqual(['CR-PLA Matte @SPARKX i7 0.4 nozzle']);

    const shelf = convert(sample('makerworld/parametric-wall-shelf-square.3mf'));
    expect(shelf.report.filaments.source).toHaveLength(8);
    expect(shelf.report.filaments.target).toMatchObject([{ preset: 'Generic PETG @SPARKX i7 0.4 nozzle', colour: '#ADB1B2', sources: [2] }]);
    expect(textOf(shelf.data, 'Metadata/model_settings.config')).not.toMatch(/key="extruder" value="[2-9]"/);
  });

  it('keeps a two-colour project two-colour, with its purge volumes', () => {
    const { data } = convert(sample('makerworld/Profile+-+128mm.3mf'));
    const settings = settingsOf(data);
    expect(settings.filament_colour).toEqual(['#161616', '#68724D']);
    expect(settings.flush_volumes_matrix).toEqual(['0', '340', '123', '0']);
    expect(settings.filament_settings_id).toEqual(['Generic PLA @SPARKX i7 0.4 nozzle', 'CR-PLA Matte @SPARKX i7 0.4 nozzle']);
  });

  it('keeps supports the creator enabled, and their tree style', () => {
    const { data } = convert(sample('makerworld/Parametric-Wall-Shelf-with-Hidden-Keyhole-Mount-rounded.3mf'));
    const settings = settingsOf(data);
    expect(settings.enable_support).toBe('1');
    expect(settings.support_type).toBe('tree(auto)');
    expect(settings.layer_height).toBe('0.26');
  });
});

describe("a filament's temperatures, fans and cooling", () => {
  const creatorValues: Config = {
    nozzle_temperature: COLOURS.map(() => '205'),
    fan_max_speed: COLOURS.map((_, i) => (i === 0 ? 'nil' : '60')),
    filament_max_volumetric_speed: COLOURS.map(() => '99'),
  };
  const preset = i7.filaments['Generic PLA @SPARKX i7 0.4 nozzle']!;

  it("come from the printer's preset by default", () => {
    const settings = settingsOf(convert(syntheticProject(creatorValues), { overflow: 'merge' }).data);
    expect(settings.nozzle_temperature).toEqual(Array(4).fill(first(preset.nozzle_temperature)));
    expect((settings.different_settings_to_system as string[]).slice(1, 5)).toEqual(['', '', '', '']);
  });

  it("can come from the creator's project, listed so the slicer keeps them", () => {
    const settings = settingsOf(convert(syntheticProject(creatorValues), { overflow: 'merge', filamentValues: 'creator' }).data);
    expect(settings.nozzle_temperature).toEqual(Array(4).fill('205'));
    // "nil" is no value of the creator's own, so the first filament keeps the preset's.
    expect((settings.fan_max_speed as string[])[0]).toBe(first(preset.fan_max_speed));
    expect((settings.fan_max_speed as string[])[1]).toBe('60');
    // A flow limit belongs to the hotend and stays the preset's.
    expect(settings.filament_max_volumetric_speed).toEqual(Array(4).fill(first(preset.filament_max_volumetric_speed)));
    const listed = (settings.different_settings_to_system as string[])[2]!.split(';');
    expect(listed).toContain('nozzle_temperature');
    expect(listed).toContain('fan_max_speed');
  });

  it('takes the standard nozzle entry when the project keeps them per nozzle type', () => {
    const perNozzle: Config = {
      filament_self_index: COLOURS.flatMap((_, i) => [String(i + 1), String(i + 1)]),
      filament_extruder_variant: COLOURS.flatMap(() => ['Direct Drive High Flow', 'Direct Drive Standard']),
      nozzle_temperature: COLOURS.flatMap(() => ['260', '215']),
    };
    const settings = settingsOf(convert(syntheticProject(perNozzle), { overflow: 'merge', filamentValues: 'creator' }).data);
    expect(settings.nozzle_temperature).toEqual(Array(4).fill('215'));
  });
});

describe.skipIf(!existsSync(join(__dirname, '..', 'src', 'assets', 'printers', 'snapmaker-u1.json')))('converting for the Snapmaker U1', () => {
  const u1 = loadPrinter('snapmaker-u1');
  const { data, report } = convertFor(syntheticProject(), u1, { overflow: 'merge' });
  const settings = settingsOf(data);

  it('is marked as a Snapmaker Orca project, without Creality Print metadata', () => {
    expect(textOf(data, '3D/3dmodel.model')).toContain(`<metadata name="Application">${u1.slicer!.application}</metadata>`);
    expect(u1.slicer!.application).toMatch(/^Snapmaker_Orca-/);
    expect(unpack(data)['Metadata/creality.config']).toBeUndefined();
    expect(textOf(data, 'Metadata/slice_info.config')).toContain('X-SM-Client-Type');
  });

  it('uses the U1 presets and its four toolheads', () => {
    expect(settings.printer_settings_id).toBe('Snapmaker U1 (0.4 nozzle)');
    expect(settings.print_settings_id).toBe('0.20mm Standard @Snapmaker U1 (0.4 nozzle)');
    expect(report.filaments.target).toHaveLength(4);
    for (const name of settings.filament_settings_id as string[]) expect(u1.filaments[name]).toBeDefined();
    expect(settings.nozzle_temperature).toHaveLength(4);
    expect(settings.nozzle_diameter).toEqual(['0.4', '0.4', '0.4', '0.4']);
  });

  // Bambu Studio values that Snapmaker Orca 2.4.1 or Creality Print 7.3 do not know; each
  // slicer would replace them with its default and list them when the project opens.
  const spelled = (values: Config, printer: PrinterBundle) => {
    const listed = Object.keys(values).join(';');
    const project = syntheticProject({ different_settings_to_system: [listed, ...COLOURS.map(() => ''), ''], ...values });
    return settingsOf(convertFor(project, printer, { overflow: 'merge' }).data);
  };
  const bambuValues: Config = {
    support_style: 'tree_organic',
    fuzzy_skin: 'disabled_fuzzy',
    ensure_vertical_shell_thickness: 'partial',
    top_surface_pattern: 'globalmonotonicline',
    sparse_infill_pattern: '2dlattice',
    ironing_pattern: 'ironingarchimedeanspiral',
  };

  it('spells Bambu values the way Snapmaker Orca and Creality Print do', () => {
    for (const printer of [u1, i7]) {
      const settings = spelled(bambuValues, printer);
      expect(settings.support_style).toBe('organic');
      expect(settings.fuzzy_skin).toBe('none');
      expect(settings.ensure_vertical_shell_thickness).toBe('ensure_moderate');
      expect(settings.top_surface_pattern).toBe('monotonicline');
      expect(settings.sparse_infill_pattern).toBe('lateral-lattice');
      expect(settings.ironing_pattern).toBe('concentric');
    }
  });

  it("keeps Bambu's zig-zag infills for Snapmaker Orca, which has them, and not for Creality Print", () => {
    expect(spelled({ sparse_infill_pattern: 'crosszag' }, u1).sparse_infill_pattern).toBe('crosszag');
    expect(spelled({ sparse_infill_pattern: 'crosszag' }, i7).sparse_infill_pattern).toBe('zig-zag');
  });
  it('leaves out what only Creality Print writes, and takes the G-code from Snapmaker Orca', () => {
    expect(settings.filament_map).toBeUndefined();
    expect(settings.filament_self_index).toBeUndefined();
    expect(settings.machine_start_gcode).toBe(first(u1.machines['Snapmaker U1 (0.4 nozzle)']!.machine_start_gcode));
    // The template was saved by Snapmaker Orca itself, so its G-code is the form a project holds.
    expect(settings.machine_start_gcode).toBe(u1.slicer!.template.machine_start_gcode);
  });
});

describe.skipIf(!existsSync(join(__dirname, '..', 'src', 'assets', 'printers', 'snapmaker-u1.json')))('a U1 project with fewer filaments than toolheads', () => {
  const u1 = loadPrinter('snapmaker-u1');
  const { data, report } = convertFor(syntheticProject(), u1, { overflow: 'merge', slots: 2 });
  const settings = settingsOf(data);

  it('lists a filament for every toolhead, so Snapmaker Orca 2.4.1 finds no nameless preset', () => {
    expect(report.filaments.target).toHaveLength(2);
    const names = settings.filament_settings_id as string[];
    expect(names).toHaveLength(4);
    expect(names[2]).toBe(names[1]);
    expect(names[3]).toBe(names[1]);
    expect(settings.filament_colour).toHaveLength(4);
    // Snapmaker Orca 2.4.2 keeps a copy of the colours; the template's own would show instead.
    expect(settings.filament_multi_colors).toEqual(settings.filament_colour);
    expect(settings.filament_diameter).toHaveLength(4);
    expect(settings.nozzle_temperature).toHaveLength(4);
    expect(settings.flush_volumes_matrix).toHaveLength(16);
    expect(settings.flush_volumes_vector).toHaveLength(8);
    expect(settings.different_settings_to_system).toHaveLength(6);
  });
});

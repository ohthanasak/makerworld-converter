// Generates the preset data the converter works from, out of local slicer installs.
//
//   src/assets/printers/<id>.json - one printer: its machine, process and filament system
//                                   presets with the `inherits` chain resolved.
//   src/assets/printers.json      - the list of Creality printers, plus facts about the template.
//   src/assets/template.json      - a complete project_settings.config saved by Creality
//                                   Print. It supplies every key the slicer writes that no
//                                   preset defines, so converted projects look native.
//
// A printer of another slicer (the Snapmaker U1, from Snapmaker Orca) carries its own
// template and packaging facts inside its file, under `slicer`, and is not listed in
// printers.json. A slicer that is not installed is skipped and its files are left alone.
//
// Usage: node scripts/build-presets.mjs [crealityProfilesDir] [crealityTemplate3mf]
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'src/assets');

const PROJECT_SETTINGS = 'Metadata/project_settings.config';
const CREALITY_CONFIG = 'Metadata/creality.config';
const SLICE_INFO = 'Metadata/slice_info.config';
const ROOT_MODEL = '3D/3dmodel.model';

// `model` is the printer_model the slicer uses; `suffix` ends converted file names.
// `slots` is how many filaments the printer holds at once; the user can raise it.
const SLICERS = [
  {
    id: 'creality',
    profilesDir: process.argv[2] ?? 'C:/Program Files/Creality/Creality Print 7.3/resources/profiles/Creality',
    // A new project saved by Creality Print 7.3.3 for a SPARKX i7 with a 0.4 mm nozzle, one Generic PLA and a cube.
    template3mf: process.argv[3] ?? join(root, '3mf-files/crealityprint/Cube.3mf'),
    printers: [
      { id: 'sparkx-i7', name: 'SPARKX i7', model: 'SPARKX i7', suffix: 'i7', slots: 4 },
      { id: 'sparkx-i8', name: 'SPARKX i8', model: 'SPARKX i8', suffix: 'i8', slots: 4 },
      { id: 'k2', name: 'K2', model: 'Creality K2', suffix: 'K2', slots: 4 },
      { id: 'k2-pro', name: 'K2 Pro', model: 'Creality K2 Pro', suffix: 'K2Pro', slots: 4 },
      { id: 'k2-plus', name: 'K2 Plus', model: 'Creality K2 Plus', suffix: 'K2Plus', slots: 4 },
      { id: 'k2-se', name: 'K2 SE', model: 'Creality K2 SE', suffix: 'K2SE', slots: 4 },
      { id: 'k3', name: 'K3', model: 'Creality K3', suffix: 'K3', slots: 4 },
    ],
  },
  {
    id: 'snapmaker',
    displayName: 'Snapmaker Orca',
    profilesDir: 'C:/Program Files/Snapmaker_Orca/resources/profiles/Snapmaker',
    // A new project saved by Snapmaker Orca 2.4.2 for a U1 with a 0.4 mm nozzle, four Generic PLA @U1
    // filaments and a cube, nothing else changed. A project opened from another printer's file would
    // carry that printer's values for whatever the U1 presets leave unset, such as the prime tower position.
    template3mf: join(root, '3mf-files/snapmaker/U1-template-2.4.2.3mf.3mf'),
    // Its preset files escape line breaks in G-code; a saved project holds the real characters.
    unescapeGcode: true,
    embedSlicer: true,
    printers: [{ id: 'snapmaker-u1', name: 'Snapmaker U1', model: 'Snapmaker U1', suffix: 'U1', slots: 4 }],
  },
];

// Bookkeeping keys of a preset file; they describe the file, not the print.
const META_KEYS = new Set(['inherits', 'instantiation', 'from', 'setting_id', 'type', 'base_id']);

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
const unescapeText = (text) => String(text).replace(/\\n/g, '\n').replace(/\\"/g, '"');

/** Presets of one kind by name. Printer models share names with machines, so they are kept apart. */
function loadDir(profilesDir, kind) {
  const presets = new Map();
  const models = new Map();
  for (const file of readdirSync(join(profilesDir, kind))) {
    if (!file.endsWith('.json')) continue;
    const json = readJson(join(profilesDir, kind, file));
    const name = json.name ?? file.slice(0, -5);
    (json.type === 'machine_model' ? models : presets).set(name, json);
  }
  return { presets, models };
}

function flatten(byName, name, seen = new Set()) {
  const preset = byName.get(name);
  if (!preset) throw new Error(`preset not found: ${name}`);
  if (seen.has(name)) throw new Error(`inheritance cycle at: ${name}`);
  seen.add(name);
  const base = preset.inherits ? flatten(byName, preset.inherits, seen) : {};
  const merged = { ...base };
  for (const [key, value] of Object.entries(preset)) {
    if (!META_KEYS.has(key)) merged[key] = value;
  }
  return merged;
}

/** Every usable (instantiated) preset of a kind, flattened. */
function flattenAll(byName) {
  const out = new Map();
  for (const [name, preset] of byName) {
    if (preset.instantiation === 'true') out.set(name, flatten(byName, name));
  }
  return out;
}

const sorted = (entries) => Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));
const worksWith = (preset, machineNames) => [preset.compatible_printers ?? []].flat().some((name) => machineNames.has(name));

function buildSlicer(slicer) {
  if (!existsSync(slicer.profilesDir) || !existsSync(slicer.template3mf)) {
    console.log(`${slicer.id}: profiles or template not found, skipped`);
    return;
  }
  const zip = unzipSync(readFileSync(slicer.template3mf), {
    filter: (f) => [PROJECT_SETTINGS, CREALITY_CONFIG, SLICE_INFO, ROOT_MODEL].includes(f.name),
  });
  const template = JSON.parse(strFromU8(zip[PROJECT_SETTINGS]));

  // Preset files keep legacy spellings ("0x0,260x0,..." or a bare "0.8") where a saved
  // project holds arrays. Reshape every value to the form the template uses for that key.
  function toTemplateShape(key, value) {
    if (!(key in template)) return value;
    const shape = template[key];
    if (!Array.isArray(shape)) return Array.isArray(value) ? (value[0] ?? '') : value;
    let items = value;
    if (!Array.isArray(items)) {
      const text = String(items).replace(/^"([\s\S]*)"$/, '$1');
      if (shape.length <= 1) items = [text];
      else items = text.split(text.includes(';') ? ';' : ',');
    }
    while (items.length < shape.length) items = [...items, items[items.length - 1] ?? ''];
    return items;
  }
  const fromPreset = (key, value) => (slicer.unescapeGcode && key.endsWith('_gcode') && typeof value === 'string' ? unescapeText(value) : value);
  const reshape = (preset) => Object.fromEntries(Object.entries(preset).map(([key, value]) => [key, toTemplateShape(key, fromPreset(key, value))]));

  const machineDir = loadDir(slicer.profilesDir, 'machine');
  const machines = flattenAll(machineDir.presets);
  const processes = flattenAll(loadDir(slicer.profilesDir, 'process').presets);
  const filaments = flattenAll(loadDir(slicer.profilesDir, 'filament').presets);

  // The template was saved with one printer's presets. Keys those presets set are that
  // printer's choices; for a printer whose presets leave one out, the slicer default applies.
  const keysOf = (preset) => (preset ? Object.keys(preset).filter((key) => key in template) : []);
  const referenceKeys = {
    machine: keysOf(machines.get(template.printer_settings_id)),
    process: keysOf(processes.get(template.print_settings_id)),
    filament: keysOf(filaments.get(template.filament_settings_id[0])),
  };

  mkdirSync(join(outDir, 'printers'), { recursive: true });
  const index = [];
  for (const printer of slicer.printers) {
    const own = [...machines].filter(([, preset]) => preset.printer_model === printer.model);
    if (own.length === 0) {
      console.log(`${printer.name}: no machine presets for "${printer.model}", skipped`);
      continue;
    }
    const names = new Set(own.map(([name]) => name));
    // Nozzle size -> machine preset name, smallest nozzle first.
    const nozzles = sorted(own.map(([name, preset]) => [String(parseFloat([preset.nozzle_diameter].flat()[0])), name]));
    const bundle = {
      id: printer.id,
      name: printer.name,
      suffix: printer.suffix,
      printerModel: printer.model,
      // A template from Snapmaker Orca names the printer's own default; its curr_bed_type is the saver's choice.
      defaultBedType: machineDir.models.get(printer.model)?.default_bed_type ?? (slicer.embedSlicer ? template.default_bed_type : undefined) ?? template.curr_bed_type,
      nozzles,
      machines: sorted(own.map(([name, preset]) => [name, reshape(preset)])),
      processes: sorted([...processes].filter(([, p]) => worksWith(p, names)).map(([name, p]) => [name, reshape(p)])),
      filaments: sorted([...filaments].filter(([, p]) => worksWith(p, names)).map(([name, p]) => [name, reshape(p)])),
    };
    if (slicer.embedSlicer) {
      const application = strFromU8(zip[ROOT_MODEL]).match(/<metadata name="Application">([^<]*)<\/metadata>/)?.[1] ?? '';
      Object.assign(bundle, {
        defaultSlots: printer.slots,
        slicer: {
          name: slicer.displayName,
          application,
          sliceInfo: zip[SLICE_INFO] ? strFromU8(zip[SLICE_INFO]) : '',
          profileVersion: readJson(join(slicer.profilesDir, '..', 'Snapmaker.json')).version,
          referenceKeys,
          minFilaments: printer.slots,
          template,
        },
      });
    }
    writeFileSync(join(outDir, 'printers', `${printer.id}.json`), JSON.stringify(bundle));
    index.push({ id: printer.id, name: printer.name, nozzles: Object.keys(nozzles), defaultSlots: printer.slots });
    console.log(
      `${printer.name}: nozzles ${Object.keys(nozzles).join('/')}, ${Object.keys(bundle.processes).length} processes, ${Object.keys(bundle.filaments).length} filaments, bed ${bundle.defaultBedType}`,
    );
  }

  if (!slicer.embedSlicer) {
    const crealityConfig = strFromU8(zip[CREALITY_CONFIG]);
    const metaValue = (key) => crealityConfig.match(new RegExp(`key="${key}" value="([^"]*)"`))?.[1] ?? '';
    writeFileSync(
      join(outDir, 'printers.json'),
      JSON.stringify({
        appVersion: metaValue('AppVersion'),
        appStage: metaValue('AppStage'),
        profileVersion: metaValue('ProfileVersion'),
        referenceKeys,
        printers: index,
      }),
    );
    writeFileSync(join(outDir, 'template.json'), JSON.stringify(template));
  }

  // Self-check: each flattened reference preset must agree with the template it produced.
  const canon = (v) => (/^-?\d+(\.\d+)?$/.test(v) ? String(parseFloat(v)) : v);
  const same = (a, b) => JSON.stringify([a].flat().map(canon)) === JSON.stringify([b].flat().map(canon));
  function check(label, preset) {
    if (!preset) return console.log(`  ${label}: MISSING`);
    const keys = keysOf(preset);
    const diff = keys.filter((k) => !same(toTemplateShape(k, fromPreset(k, preset[k])), template[k]));
    console.log(`  ${label}: ${keys.length} shared keys, ${diff.length} differ${diff.length ? ` -> ${diff.join(', ')}` : ''}`);
  }
  console.log(`${slicer.id} template: ${Object.keys(template).length} keys`);
  check('machine ', machines.get(template.printer_settings_id));
  check('process ', processes.get(template.print_settings_id));
  check('filament', filaments.get(template.filament_settings_id[0]));
}

for (const slicer of SLICERS) buildSlicer(slicer);

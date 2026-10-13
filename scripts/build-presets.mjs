// Generates the preset data the converter works from, out of a local Creality Print install.
//
//   src/assets/printers/<id>.json - one printer: its machine, process and filament system
//                                   presets with the `inherits` chain resolved.
//   src/assets/printers.json      - the list of printers, plus facts about the template.
//   src/assets/template.json      - a complete project_settings.config saved by Creality
//                                   Print. It supplies every key the slicer writes that no
//                                   preset defines, so converted projects look native.
//
// Usage: node scripts/build-presets.mjs [profilesDir] [template3mf]
import { readFileSync, readdirSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const profilesDir =
  process.argv[2] ?? 'C:/Program Files/Creality/Creality Print 7.3/resources/profiles/Creality';
const template3mf = process.argv[3] ?? join(root, '3mf-files/crealitycloud/organizer#3 sparkx-i7.3mf');
const outDir = join(root, 'src/assets');

// `model` is the printer_model the slicer uses; `suffix` ends converted file names.
// `slots` is how many filaments one filament system holds; the user can raise it.
const PRINTERS = [
  { id: 'sparkx-i7', name: 'SPARKX i7', model: 'SPARKX i7', suffix: 'i7', slots: 4 },
  { id: 'sparkx-i8', name: 'SPARKX i8', model: 'SPARKX i8', suffix: 'i8', slots: 4 },
  { id: 'k2', name: 'K2', model: 'Creality K2', suffix: 'K2', slots: 4 },
  { id: 'k2-pro', name: 'K2 Pro', model: 'Creality K2 Pro', suffix: 'K2Pro', slots: 4 },
  { id: 'k2-plus', name: 'K2 Plus', model: 'Creality K2 Plus', suffix: 'K2Plus', slots: 4 },
  { id: 'k2-se', name: 'K2 SE', model: 'Creality K2 SE', suffix: 'K2SE', slots: 4 },
  { id: 'k3', name: 'K3', model: 'Creality K3', suffix: 'K3', slots: 4 },
];

// Bookkeeping keys of a preset file; they describe the file, not the print.
const META_KEYS = new Set(['inherits', 'instantiation', 'from', 'setting_id', 'type', 'base_id']);

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

/** Presets of one kind by name. Printer models share names with machines, so they are kept apart. */
function loadDir(kind) {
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

const zip = unzipSync(readFileSync(template3mf), {
  filter: (f) => f.name === 'Metadata/project_settings.config' || f.name === 'Metadata/creality.config',
});
const template = JSON.parse(strFromU8(zip['Metadata/project_settings.config']));
const crealityConfig = strFromU8(zip['Metadata/creality.config']);
const metaValue = (key) => crealityConfig.match(new RegExp(`key="${key}" value="([^"]*)"`))?.[1] ?? '';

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

const reshape = (preset) => Object.fromEntries(Object.entries(preset).map(([key, value]) => [key, toTemplateShape(key, value)]));
const sorted = (entries) => Object.fromEntries([...entries].sort(([a], [b]) => a.localeCompare(b)));

const machineDir = loadDir('machine');
const machines = flattenAll(machineDir.presets);
const processes = flattenAll(loadDir('process').presets);
const filaments = flattenAll(loadDir('filament').presets);

const worksWith = (preset, machineNames) => [preset.compatible_printers ?? []].flat().some((name) => machineNames.has(name));

rmSync(join(outDir, 'printers'), { recursive: true, force: true });
mkdirSync(join(outDir, 'printers'), { recursive: true });

const index = [];
for (const printer of PRINTERS) {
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
    defaultBedType: machineDir.models.get(printer.model)?.default_bed_type ?? template.curr_bed_type,
    nozzles,
    machines: sorted(own.map(([name, preset]) => [name, reshape(preset)])),
    processes: sorted([...processes].filter(([, p]) => worksWith(p, names)).map(([name, p]) => [name, reshape(p)])),
    filaments: sorted([...filaments].filter(([, p]) => worksWith(p, names)).map(([name, p]) => [name, reshape(p)])),
  };
  writeFileSync(join(outDir, 'printers', `${printer.id}.json`), JSON.stringify(bundle));
  index.push({ id: printer.id, name: printer.name, nozzles: Object.keys(nozzles), defaultSlots: printer.slots });
  console.log(
    `${printer.name}: nozzles ${Object.keys(nozzles).join('/')}, ${Object.keys(bundle.processes).length} processes, ${Object.keys(bundle.filaments).length} filaments, bed ${bundle.defaultBedType}`,
  );
}

// The template was saved with one printer's presets. Keys those presets set are that
// printer's choices; for a printer whose presets leave one out, the slicer default applies.
const keysOf = (preset) => (preset ? Object.keys(preset).filter((key) => key in template) : []);
const referenceKeys = {
  machine: keysOf(machines.get(template.printer_settings_id)),
  process: keysOf(processes.get(template.print_settings_id)),
  filament: keysOf(filaments.get(template.filament_settings_id[0])),
};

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

// Self-check: each flattened reference preset must agree with the template it produced.
const canon = (v) => (/^-?\d+(\.\d+)?$/.test(v) ? String(parseFloat(v)) : v);
const same = (a, b) => JSON.stringify([a].flat().map(canon)) === JSON.stringify([b].flat().map(canon));
function check(label, preset) {
  if (!preset) return console.log(`  ${label}: MISSING`);
  const keys = keysOf(preset);
  const diff = keys.filter((k) => !same(toTemplateShape(k, preset[k]), template[k]));
  console.log(`  ${label}: ${keys.length} shared keys, ${diff.length} differ${diff.length ? ` -> ${diff.join(', ')}` : ''}`);
}
console.log(`template: ${Object.keys(template).length} keys, Creality Print ${metaValue('AppVersion')}, profiles ${metaValue('ProfileVersion')}`);
check('machine ', machines.get(template.printer_settings_id));
check('process ', processes.get(template.print_settings_id));
check('filament', filaments.get(template.filament_settings_id[0]));

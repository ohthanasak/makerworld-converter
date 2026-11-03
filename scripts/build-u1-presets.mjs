// Generates src/assets/u1-machine.json from a local Snapmaker Orca install: the machine
// G-code and process preset names that the bundled upstream engine has older versions of.
// usage: node scripts/build-u1-presets.mjs [profile folder]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const profiles = process.argv[2] ?? 'C:/Program Files/Snapmaker_Orca/resources/profiles/Snapmaker';
const NOZZLES = ['0.2', '0.4', '0.6', '0.8'];

const parse = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));

function machine(name) {
  const preset = parse(join(profiles, 'machine', `${name}.json`));
  return { ...(preset.inherits ? machine(preset.inherits) : {}), ...preset };
}

// Preset files escape line breaks; a project stores the real characters. Checked against
// projects saved by Snapmaker Orca 2.4.1: the result is identical byte for byte.
const unescape = (text) => String(text).replace(/\\n/g, '\n').replace(/\\"/g, '"');

const nozzles = {};
for (const nozzle of NOZZLES) {
  const preset = machine(`Snapmaker U1 (${nozzle} nozzle)`);
  const gcode = Object.keys(preset)
    .filter((key) => key.endsWith('_gcode'))
    .sort()
    .map((key) => [key, unescape(preset[key])]);
  nozzles[nozzle] = { gcode: Object.fromEntries(gcode) };
}

const processes = readdirSync(join(profiles, 'process'))
  .map((file) => file.replace(/\.json$/, ''))
  .filter((name) => /@Snapmaker U1 \(\d\.\d nozzle\)$/.test(name))
  .sort();

// The filament presets a user can pick for the U1. A name outside this list makes Snapmaker
// Orca treat the filament as a custom preset carried by the project, and warn about its G-code.
const filamentPresets = new Map(
  readdirSync(join(profiles, 'filament'))
    .filter((file) => file.endsWith('.json'))
    .map((file) => parse(join(profiles, 'filament', file)))
    .map((preset) => [preset.name, preset]),
);
const filaments = [...filamentPresets.values()]
  .filter((preset) => preset.instantiation === 'true' && [preset.compatible_printers ?? []].flat().some((printer) => /^Snapmaker U1 /.test(printer)))
  .map((preset) => preset.name)
  .sort();

function filamentFlowLimit(name) {
  const preset = filamentPresets.get(name);
  if (!preset) return undefined;
  const own = [preset.filament_max_volumetric_speed ?? []].flat()[0];
  return own === undefined && preset.inherits ? filamentFlowLimit(preset.inherits) : own;
}
// The most each preset lets the U1 push through its hotend, in mm3/s. One preset ships a blank.
const filamentFlowLimits = Object.fromEntries(filaments.map((name) => [name, filamentFlowLimit(name)]).filter(([, limit]) => limit));

const profileVersion = parse(join(profiles, '..', 'Snapmaker.json')).version;
writeFileSync(join(root, 'src/assets/u1-machine.json'), `${JSON.stringify({ profileVersion, nozzles, processes, filaments, filamentFlowLimits }, null, 1)}\n`);
console.log(`u1-machine.json: profile ${profileVersion}, ${processes.length} process presets, ${filaments.length} filament presets`);

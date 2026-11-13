// The Snapmaker U1 target. Conversion is done by the upstream engine bundled from
// vendor/makerworld-to-snapmaker-u1 (u1-engine.js), loaded as a classic script before this
// code; the Creality converter in src/core is not involved. Upstream's files stay untouched,
// so what needs correcting is passed in as options or fixed in its output here.
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { filamentUsage } from '../core/convert';
import type { PrinterInfo } from '../core/types';
import { t } from './i18n';

export const U1_PRINTER_ID = 'snapmaker-u1';

export const U1_PRINTER: PrinterInfo = {
  id: U1_PRINTER_ID,
  name: 'Snapmaker U1',
  nozzles: ['0.2', '0.4', '0.6', '0.8'],
  defaultSlots: 4,
};

/** In the engine's language, as its warnings are; `u1WarningText` translates it. */
export const U1_FLOW_LIMIT_LOST = 'Filament flow limits could not be read from this project.';

/** The toolheads on a U1, and so the filaments one print can use. */
const U1_TOOLHEADS = 4;

export const isU1 = (printerId: string) => printerId === U1_PRINTER_ID;

/** Generated from Snapmaker Orca by `npm run presets:u1`. */
export interface U1Machine {
  profileVersion: string;
  nozzles: Record<string, { gcode: Record<string, string> } | undefined>;
  /** Names of the process presets Snapmaker Orca has for the U1. */
  processes: string[];
  /** Names of the filament presets Snapmaker Orca has for the U1. */
  filaments: string[];
  /** The flow limit of those presets in mm3/s, as text. */
  filamentFlowLimits: Record<string, string | undefined>;
}

export interface U1Filament {
  slot: number;
  colour: string;
  type: string;
  preset: string;
}

export interface U1Action {
  id: string;
  /** The engine's own wording, in English. */
  reason: string;
}

export interface U1Report {
  sourceProcess: string;
  targetProcess: string;
  nozzle: string;
  /** The nozzle the project was made for, when it is not the one being printed with. */
  otherNozzle?: string;
  /** The creator's layer height, when this nozzle cannot print it. */
  layerClamped?: { from: string; to: string };
  filaments: U1Filament[];
  /** The project was already made for the U1, so the file was left as it is. */
  unchanged: boolean;
  /** How many filaments the fullest plate needs, when that is more than the U1 has toolheads. */
  tooManyOnPlate?: number;
  actions: U1Action[];
  /** Problems the engine found, in its own English wording. */
  warnings: string[];
}

/** The parts of the engine's project object that the report reads. */
export interface U1Project {
  original?: { settings?: Record<string, unknown> };
  filaments?: { source?: unknown[] };
  compatibility?: { warnings?: unknown[]; actions?: { id?: unknown; reason?: unknown }[] };
  u1?: { settings?: Record<string, unknown> };
}

interface EngineOptions {
  debugReport: boolean;
  forceBrimOff: boolean;
  customPrinterProfile: {
    id: string;
    printer_settings_id: string;
    inheritedFrom: string;
    overrides: Record<string, string>;
  };
  selectedCustomPrinterProfileId: string;
  onProjectReport: (project: U1Project) => void;
}
type Engine = (input: Uint8Array, options: EngineOptions) => Promise<Uint8Array>;

const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value === undefined ? [] : [String(value)]);
const firstOf = (value: unknown) => listOf(value)[0] ?? '';

/** Turns the engine's project into what the report shows. */
export function summarizeU1Project(
  project: U1Project,
  details: { unchanged?: boolean; usage?: { used: number[]; maxPerPlate: number } | null } = {},
): U1Report {
  const settings = project.u1?.settings ?? {};
  const colours = listOf(settings.filament_colour);
  const types = listOf(settings.filament_type);
  const presets = listOf(settings.filament_settings_id);
  const all = colours.map((colour, index) => ({
    slot: index + 1,
    colour: colour.slice(0, 7),
    type: types[index] ?? '',
    preset: presets[index] ?? '',
  }));
  // The lists hold unused filaments, and padding up to four toolheads; neither is news.
  const used = details.usage?.used ?? [];
  const sourceCount = project.filaments?.source?.length ?? colours.length;
  const filaments = used.length > 0 ? all.filter((f) => used.includes(f.slot)) : all.slice(0, Math.max(sourceCount, 1));

  const nozzle = firstOf(settings.nozzle_diameter);
  const sourceNozzle = firstOf(project.original?.settings?.nozzle_diameter);
  const mostOnPlate = details.usage?.maxPerPlate ?? 0;
  const sourceLayer = firstOf(project.original?.settings?.layer_height);
  const layer = firstOf(settings.layer_height);
  const otherNozzle = sourceNozzle && sourceNozzle !== nozzle;
  return {
    sourceProcess: firstOf(project.original?.settings?.print_settings_id),
    targetProcess: firstOf(settings.print_settings_id),
    nozzle,
    ...(otherNozzle ? { otherNozzle: sourceNozzle } : {}),
    ...(otherNozzle && sourceLayer && layer && parseFloat(sourceLayer) !== parseFloat(layer) ? { layerClamped: { from: sourceLayer, to: layer } } : {}),
    filaments,
    unchanged: details.unchanged ?? false,
    ...(mostOnPlate > U1_TOOLHEADS ? { tooManyOnPlate: mostOnPlate } : {}),
    actions: (project.compatibility?.actions ?? [])
      .map((action) => ({ id: String(action.id ?? ''), reason: String(action.reason ?? '') }))
      .filter((action) => action.reason),
    warnings: listOf(project.compatibility?.warnings),
  };
}

const PROJECT_SETTINGS = 'Metadata/project_settings.config';

/**
 * The settings of a project already saved for the U1, or null for anything else. The engine
 * is written for Bambu projects: given a U1 project it replaces the creator's values and the
 * newer machine G-code with its bundled profile, so such a project must not go through it.
 */
function nativeU1Settings(bytes: Uint8Array): Record<string, unknown> | null {
  try {
    const raw = unzipSync(bytes, { filter: (file) => file.name === PROJECT_SETTINGS })[PROJECT_SETTINGS];
    const settings = raw ? (JSON.parse(strFromU8(raw)) as Record<string, unknown>) : null;
    return settings && firstOf(settings.printer_model) === U1_PRINTER.name ? settings : null;
  } catch {
    // Not readable here: the engine reports what is wrong with the file.
    return null;
  }
}

/**
 * The preset Snapmaker Orca knows by this name. The engine's names ("0.20 Standard @...") are
 * older than the ones Snapmaker Orca 2.4 lists and saves ("0.20mm Standard @..."). A style it
 * no longer has falls back to one of the same layer height; values stay in the project either way.
 */
export function installedProcessName(name: string, processes: string[]): string {
  if (processes.includes(name)) return name;
  const parts = name.match(/^(\d+\.\d+)(?:mm)? (.+?) (@Snapmaker U1 \(\d\.\d nozzle\))$/);
  if (!parts) return name;
  const [, height, style, printer] = parts;
  const candidates = [`${height}mm ${style} ${printer}`, `${height}mm Standard ${printer}`];
  return (
    candidates.find((candidate) => processes.includes(candidate)) ??
    processes.find((process) => process.startsWith(`${height}mm `) && process.endsWith(printer!)) ??
    name
  );
}

/**
 * A filament's temperatures and cooling, which the creator chose for that material. Their names
 * lack the `filament_` prefix, so the engine takes them all from its PLA template. Pressure
 * advance is left out on purpose: it is tuned to a hotend, and the U1's differs from Bambu's.
 */
const MATERIAL_SETTINGS = new Set([
  'nozzle_temperature',
  'nozzle_temperature_initial_layer',
  'nozzle_temperature_range_low',
  'nozzle_temperature_range_high',
  'temperature_vitrification',
  'chamber_temperature',
  'activate_chamber_temp_control',
  'cool_plate_temp',
  'cool_plate_temp_initial_layer',
  'eng_plate_temp',
  'eng_plate_temp_initial_layer',
  'hot_plate_temp',
  'hot_plate_temp_initial_layer',
  'textured_plate_temp',
  'textured_plate_temp_initial_layer',
  'textured_cool_plate_temp',
  'textured_cool_plate_temp_initial_layer',
  'supertack_plate_temp',
  'supertack_plate_temp_initial_layer',
  'fan_min_speed',
  'fan_max_speed',
  'fan_cooling_layer_time',
  'full_fan_speed_layer',
  'close_fan_the_first_x_layers',
  'enable_overhang_bridge_fan',
  'overhang_fan_speed',
  'overhang_fan_threshold',
  'internal_bridge_fan_speed',
  'ironing_fan_speed',
  'support_material_interface_fan_speed',
  'additional_cooling_fan_speed',
  'reduce_fan_stop_start_freq',
  'slow_down_for_layer_cooling',
  'slow_down_layer_time',
  'slow_down_min_speed',
  'dont_slow_down_outer_wall',
  'activate_air_filtration',
  'during_print_exhaust_fan_speed',
  'complete_print_exhaust_fan_speed',
]);

const isFilamentSetting = (key: string) => key.startsWith('filament_') || MATERIAL_SETTINGS.has(key);

/**
 * Newer Bambu projects store filament settings per nozzle type, and a filament need not have
 * as many types as the next: `filament_self_index` says which filament each entry belongs to.
 * The engine only reads one or two entries per filament and drops any other list whole, which
 * leaves the slicer's default of 2 mm3/s as the flow limit. So each list is reduced to the
 * standard nozzle's entry for each filament before the engine sees it.
 * Returns whether anything changed; `settings` is changed in place.
 */
export function flattenFilamentVariants(settings: Record<string, unknown>): boolean {
  const owners = listOf(settings.filament_self_index);
  const count = listOf(settings.filament_settings_id).length;
  if (count === 0 || owners.length <= count) return false;
  const variants = listOf(settings.filament_extruder_variant);
  const picks: number[] = [];
  for (let slot = 1; slot <= count; slot++) {
    const entries = owners.flatMap((owner, index) => (owner === String(slot) ? [index] : []));
    const pick = entries.find((index) => variants[index] === 'Direct Drive Standard') ?? entries[0];
    if (pick === undefined) return false;
    picks.push(pick);
  }
  for (const [key, value] of Object.entries(settings)) {
    if (isFilamentSetting(key) && Array.isArray(value) && value.length === owners.length) settings[key] = picks.map((index) => value[index]);
  }
  return true;
}

// Which filament a slot is, rather than how it prints: these stay as the engine set them.
const FILAMENT_IDENTITY = new Set([
  'filament_settings_id',
  'filament_vendor',
  'filament_type',
  'filament_colour',
  'filament_ids',
  'filament_is_support',
  'filament_self_index',
  'filament_extruder_variant',
  'filament_start_gcode',
  'filament_end_gcode',
]);

/**
 * The engine writes its PLA template's values by slot number wherever it does not copy the source,
 * whatever the material: a TPU gets a PLA's flow limit, and every filament a PLA's temperatures.
 * The creator's value for that filament is the right one. Returns, per slot, the keys restored.
 */
function restoreCreatorFilamentValues(out: Record<string, unknown>, source: Record<string, unknown>): string[][] {
  const count = listOf(source.filament_settings_id).length;
  const restored: string[][] = Array.from({ length: count }, () => []);
  for (const [key, value] of Object.entries(out)) {
    const creator = source[key];
    if (!isFilamentSetting(key) || FILAMENT_IDENTITY.has(key) || !Array.isArray(value) || !Array.isArray(creator)) continue;
    const step = creator.length === count ? 1 : creator.length === count * 2 ? 2 : 0;
    if (step === 0) continue;
    const list = [...value];
    for (let slot = 0; slot < count; slot++) {
      const own = creator[slot * step];
      // "nil" is how a project says it has no value of its own for this.
      if (own === '' || own === undefined || own === 'nil') continue;
      list[slot] = own;
      restored[slot]!.push(key);
    }
    out[key] = list;
  }
  return restored;
}

/**
 * On opening a project, Snapmaker Orca's window replaces every value of a system preset that is
 * not listed here with the preset's own (PresetCollection::load_external_preset), although its
 * command line uses the file as it is. So what the project keeps has to be listed.
 */
function listAsChanges(out: Record<string, unknown>, restored: string[][]) {
  if (!Array.isArray(out.different_settings_to_system)) return;
  const diff = out.different_settings_to_system.map(String);
  restored.forEach((keys, slot) => {
    const listed = (diff[slot + 1] ?? '').split(';').filter(Boolean);
    diff[slot + 1] = [...new Set([...listed, ...keys])].join(';');
  });
  out.different_settings_to_system = diff;
}

/**
 * A flow limit is about the hotend as much as the material, and the creator's was set on another
 * printer. As for Creality printers, it may lower what the preset allows but not raise it.
 * Returns whether any limit came down; `out` is changed in place.
 */
function limitFlowToPreset(out: Record<string, unknown>, machine: U1Machine): boolean {
  if (!Array.isArray(out.filament_max_volumetric_speed)) return false;
  const names = listOf(out.filament_settings_id);
  let lowered = false;
  out.filament_max_volumetric_speed = out.filament_max_volumetric_speed.map((value, slot) => {
    const limit = machine.filamentFlowLimits[names[slot] ?? ''];
    if (limit === undefined || !(parseFloat(String(value)) > parseFloat(limit))) return value;
    lowered = true;
    return limit;
  });
  return lowered;
}

/** The U1 preset for a filament: its own name if the U1 has it, otherwise the generic one of its material. */
export function u1FilamentPreset(name: string, type: string, nozzle: string, filaments: string[]): string {
  const forNozzle = (preset: string) => [`${preset} @U1 ${nozzle} nozzle`, preset].find((candidate) => filaments.includes(candidate));
  return forNozzle(name) ?? forNozzle(`Generic ${type}`) ?? forNozzle(`Generic ${type.split('-')[0]}`) ?? name;
}

// What the engine lists to make the slicer treat a filament as the project's own preset.
const PROJECT_PRESET_DIFF = new Set(['filament_settings_id', 'filament_vendor', 'filament_type', 'filament_colour', 'filament_ids']);
const FILAMENT_GCODE_DIFF = new Set(['filament_start_gcode', 'filament_end_gcode']);

/**
 * The engine keeps the source's preset name for anything not generic, like "Bambu PLA Matte
 * @BBL P1S 0.4 nozzle". Snapmaker Orca warns on opening about a name it does not have, and about
 * G-code listed as changed (PresetBundle::validate_presets), and that G-code really is for the
 * other printer (`M142` went into the sliced file). Each slot gets a U1 preset and loses the
 * G-code, even under a name the U1 shares; the creator's values stay in the project.
 */
function useU1FilamentPresets(out: Record<string, unknown>, machine: U1Machine, nozzle: string) {
  const names = listOf(out.filament_settings_id);
  const types = listOf(out.filament_type);
  const diff = Array.isArray(out.different_settings_to_system) ? out.different_settings_to_system.map(String) : null;
  const setSlot = (key: string, slot: number, value: string) => {
    if (Array.isArray(out[key])) out[key] = (out[key] as unknown[]).map((item, index) => (index === slot ? value : item));
  };
  const dropFromDiff = (slot: number, keys: Set<string>) => {
    if (diff?.[slot + 1]) diff[slot + 1] = diff[slot + 1]!.split(';').filter((key) => key && !keys.has(key)).join(';');
  };
  names.forEach((name, slot) => {
    setSlot('filament_start_gcode', slot, '');
    setSlot('filament_end_gcode', slot, '');
    dropFromDiff(slot, FILAMENT_GCODE_DIFF);
    const preset = u1FilamentPreset(name, types[slot] ?? '', nozzle, machine.filaments);
    if (preset === name) return;
    setSlot('filament_settings_id', slot, preset);
    if (machine.filaments.includes(name)) return;
    setSlot('filament_vendor', slot, 'Generic');
    setSlot('filament_ids', slot, '');
    dropFromDiff(slot, PROJECT_PRESET_DIFF);
  });
  if (diff) out.different_settings_to_system = diff;
}

/** Corrects what the engine wrote. Returns a new object; the input is not changed. */
export function finishU1Settings(
  settings: Record<string, unknown>,
  machine: U1Machine,
  nozzle: string,
  source: Record<string, unknown> = {},
): Record<string, unknown> {
  const out = { ...settings };
  out.print_settings_id = installedProcessName(firstOf(settings.print_settings_id), machine.processes);

  // The G-code is the system preset's own, so it must not count as a change to that preset.
  const gcodeKeys = new Set(Object.keys(machine.nozzles[nozzle]?.gcode ?? {}));
  if (Array.isArray(settings.different_settings_to_system)) {
    const diff = settings.different_settings_to_system.map(String);
    // The printer's differences come after one entry per filament, and the engine pads to the toolheads.
    const machineSlot = Math.max(U1_TOOLHEADS, listOf(settings.filament_settings_id).length) + 1;
    diff[machineSlot] = (diff[machineSlot] ?? '')
      .split(';')
      .filter((key) => key && !gcodeKeys.has(key))
      .join(';');
    out.different_settings_to_system = diff;
  }

  // The engine fills this only for the filaments in the source, leaving blanks after them.
  if (Array.isArray(settings.filament_self_index)) {
    out.filament_self_index = settings.filament_self_index.map((value, index) => (String(value) === '' ? String(index + 1) : String(value)));
  }
  const restored = restoreCreatorFilamentValues(out, source);
  useU1FilamentPresets(out, machine, nozzle);
  listAsChanges(out, restored);
  fillFilamentBlanks(out);
  clampLayerHeights(out);
  return out;
}

// Text a filament may really leave empty; every other filament setting needs a value. An id
// names one exact filament, so another slot's would be wrong.
const BLANK_IS_VALID = /(_gcode|_notes|^filament_ids)$/;

/**
 * The engine pads filament lists it does not know with blanks, and Snapmaker Orca crashes on
 * some of them ("Invalid value provided for parameter filament_is_high_temperature"). A padded
 * slot takes the value before it; a list with no value at all is left to the slicer's default.
 */
function fillFilamentBlanks(settings: Record<string, unknown>) {
  for (const [key, value] of Object.entries(settings)) {
    if (!key.startsWith('filament_') || BLANK_IS_VALID.test(key) || !Array.isArray(value)) continue;
    const list = value.map(String);
    if (!list.includes('')) continue;
    const known = list.find((item) => item !== '');
    if (known === undefined) {
      delete settings[key];
      continue;
    }
    let last = known;
    settings[key] = list.map((item) => (last = item === '' ? last : item));
  }
}

/** The creator's layer height may be more than a smaller nozzle can print, which the slicer refuses. */
function clampLayerHeights(settings: Record<string, unknown>) {
  const min = parseFloat(firstOf(settings.min_layer_height));
  const max = parseFloat(firstOf(settings.max_layer_height));
  if (!Number.isFinite(min) || !Number.isFinite(max)) return;
  for (const key of ['layer_height', 'initial_layer_print_height']) {
    const value = parseFloat(firstOf(settings[key]));
    if (Number.isFinite(value) && (value < min || value > max)) settings[key] = String(Math.min(Math.max(value, min), max));
  }
}

const isAlreadyCompressed = (name: string) => /\.(png|jpe?g|webp|gif)$/i.test(name);

function withSettings(output: Uint8Array, settings: Record<string, unknown>): Uint8Array {
  const entries = unzipSync(output);
  const files: Zippable = {};
  for (const [name, data] of Object.entries(entries)) {
    // Folders come out of the engine's archive as empty entries; only files belong in a 3MF.
    if (name.endsWith('/')) continue;
    const content = name === PROJECT_SETTINGS ? strToU8(JSON.stringify(settings, null, 4)) : data;
    files[name] = [content, { level: isAlreadyCompressed(name) ? 0 : 6 }];
  }
  return zipSync(files);
}

/** The file to give the engine: the same bytes unless its filament lists need flattening. */
function engineInput(bytes: Uint8Array): Uint8Array {
  try {
    const entries = unzipSync(bytes);
    const raw = entries[PROJECT_SETTINGS];
    if (!raw) return bytes;
    const settings = JSON.parse(strFromU8(raw)) as Record<string, unknown>;
    if (!flattenFilamentVariants(settings)) return bytes;
    entries[PROJECT_SETTINGS] = strToU8(JSON.stringify(settings));
    return zipSync(entries, { level: 1 });
  } catch {
    // Not readable here: the engine reports what is wrong with the file.
    return bytes;
  }
}

function usageOf(bytes: Uint8Array) {
  try {
    return filamentUsage(bytes);
  } catch {
    return null;
  }
}

interface EngineFailure {
  message?: string;
  code?: string;
  stage?: string;
}

/** The engine's messages are in English and mention a report this extension does not have. */
function engineFailureText(stage: string | undefined): string {
  switch (stage) {
    case 'copy-input':
      return t('u1.error.copy-input');
    case 'load-source-zip':
      return t('u1.error.load-source-zip');
    case 'parse-source-project':
      return t('u1.error.parse-source-project');
    case 'build-u1-project':
      return t('u1.error.build-u1-project');
    default:
      return t('u1.error.other');
  }
}

/** A project already made for the U1, to be saved unchanged, with what the report shows; null for any other. */
export function keepNativeU1(bytes: Uint8Array, nozzle: string): { data: Uint8Array; report: U1Report } | null {
  const native = nativeU1Settings(bytes);
  if (!native) return null;
  // Here the project keeps its own nozzle, so the other one is the one in the settings.
  const report = summarizeU1Project({ original: { settings: native }, u1: { settings: native } }, { unchanged: true, usage: usageOf(bytes) });
  return { data: bytes, report: report.nozzle === nozzle ? report : { ...report, otherNozzle: nozzle } };
}

export async function convertForU1(bytes: Uint8Array, nozzle: string, machine: U1Machine): Promise<{ data: Uint8Array; report: U1Report }> {
  const kept = keepNativeU1(bytes, nozzle);
  if (kept) return kept;
  const usage = usageOf(bytes);

  const engine = (globalThis as unknown as { convertToU1: Engine }).convertToU1;
  const printerId = `Snapmaker U1 (${nozzle} nozzle)`;
  let project: U1Project = {};
  let output: Uint8Array;
  try {
    output = await engine(engineInput(bytes), {
      debugReport: false,
      // Whether to print a brim is the creator's choice, not something to switch off.
      forceBrimOff: false,
      // Without a printer profile the engine always converts for a 0.4 mm nozzle.
      customPrinterProfile: { id: printerId, printer_settings_id: printerId, inheritedFrom: printerId, overrides: machine.nozzles[nozzle]?.gcode ?? {} },
      selectedCustomPrinterProfileId: printerId,
      onProjectReport: (result) => (project = result),
    });
  } catch (cause) {
    const failure = (cause ?? {}) as EngineFailure;
    throw Object.assign(new Error(engineFailureText(failure.stage)), { code: failure.code, cause });
  }

  const settings = finishU1Settings(project.u1?.settings ?? {}, machine, nozzle, project.original?.settings ?? {});
  const flowLowered = limitFlowToPreset(settings, machine);
  const report = summarizeU1Project({ ...project, u1: { settings } }, { usage });
  const engineNames = listOf(project.u1?.settings?.filament_settings_id);
  const renamed = engineNames.some((name, index) => !machine.filaments.includes(name) && name !== listOf(settings.filament_settings_id)[index]);
  return {
    data: withSettings(output, settings),
    report: {
      ...report,
      actions: [
        ...report.actions,
        ...(renamed ? [{ id: 'use-u1-filament-preset', reason: 'Filament presets for other printers were replaced by U1 presets.' }] : []),
        ...(flowLowered ? [{ id: 'limit-u1-flow', reason: 'Filament flow limits were lowered to those of the U1 presets.' }] : []),
      ],
      // Without this limit the slicer falls back to 2 mm3/s, and prints take several times as long.
      warnings: [...report.warnings, ...(settings.filament_max_volumetric_speed === undefined ? [U1_FLOW_LIMIT_LOST] : [])],
    },
  };
}

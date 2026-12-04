import { message, type Message } from './messages';
import {
  first,
  type AppliedSetting,
  type Config,
  type ConfigValue,
  type FilamentPlan,
  type FilamentValues,
  type PrinterCatalog,
  type Target,
  slicerName,
  worksWith,
} from './types';

export interface ProcessChoice {
  name: string;
  reason: Message;
}

// Presets for one specific kind of print; only chosen when the source asks for them by name.
const SPECIAL_PROCESS = /HueForge|Spiral Vase|Flat Surface|Fast/i;

const processLabel = (name: string) => name.match(/^\s*[\d.]+\s*mm\s+(.+?)\s*@/)?.[1]?.toLowerCase() ?? '';

/** Picks the printer's process preset closest to the one the source project was built on. */
export function resolveProcess(source: Config, target: Target): ProcessChoice {
  const { printer, machineName } = target;
  const candidates = Object.entries(printer.processes)
    .filter(([, config]) => worksWith(config, machineName))
    .map(([name, config]) => ({ name, layer: parseFloat(first(config.layer_height)), label: processLabel(name) }));

  // A user preset names its system parent in inherits_group; that parent carries the label.
  const sourceName = first([source.inherits_group ?? []].flat().slice(0, 1)) || first(source.print_settings_id);
  const wantedLabel = processLabel(sourceName);
  const wantedLayer = parseFloat(first(source.layer_height));

  const sameLayer = candidates.filter((c) => Math.abs(c.layer - wantedLayer) < 1e-6);
  const byLabel = sameLayer.find((c) => c.label === wantedLabel);
  if (byLabel) return { name: byLabel.name, reason: message('PROCESS_SAME_PROFILE', { label: wantedLabel }) };

  const standard = sameLayer.find((c) => c.label === 'standard') ?? sameLayer.find((c) => !SPECIAL_PROCESS.test(c.name));
  if (standard) return { name: standard.name, reason: message('PROCESS_SAME_LAYER') };

  const general = candidates.filter((c) => !SPECIAL_PROCESS.test(c.name));
  const nearest = general
    .filter((c) => Number.isFinite(wantedLayer))
    .sort((a, b) => Math.abs(a.layer - wantedLayer) - Math.abs(b.layer - wantedLayer) || Number(b.label === 'standard') - Number(a.label === 'standard'))[0];
  if (nearest) return { name: nearest.name, reason: message('PROCESS_NEAREST_LAYER', { layer: wantedLayer }) };

  return { name: first(printer.machines[machineName]?.default_print_profile), reason: message('PROCESS_DEFAULT') };
}

// Keys the presets carry about themselves rather than about the print.
const PRESET_BOOKKEEPING = new Set(['name', 'compatible_printers', 'filament_id', 'bed_type']);

// Process settings that must not come from another printer's project.
const NEVER_FROM_SOURCE = new Set(['print_settings_id', 'wipe_tower_x', 'wipe_tower_y', 'filename_format', 'print_compatible_printers']);

// Settings that name a filament slot. Support ones use 0 for "same as the object";
// Bambu Studio writes 1 in the others by default, so there only a creator's change counts.
export const SUPPORT_FILAMENT_KEYS = ['support_filament', 'support_interface_filament'];
export const FILAMENT_REFERENCE_KEYS = [...SUPPORT_FILAMENT_KEYS, 'wall_filament', 'sparse_infill_filament', 'solid_infill_filament'];

/** Keys the creator changed from the system process preset the project is based on. */
export const creatorProcessKeys = (source: Config) =>
  new Set(first(source.different_settings_to_system).split(';').filter(Boolean));

// Values Bambu Studio writes that Creality Print and Snapmaker Orca spell differently or
// lack. A value the slicer does not know is replaced with its default when the project
// opens, and Snapmaker Orca lists it in a dialog. Compared against the enum maps in
// PrintConfig.cpp of Bambu Studio, Creality Print v7.3.2 and Snapmaker Orca v2.4.1; values
// both slicers already convert on load (zig-zag, draft_shield "limited") are left alone.
type Translations = Record<string, Record<string, string>>;
const SOLID_PATTERN = { globalmonotonicline: 'monotonicline' };
const VALUE_TRANSLATIONS: Translations = {
  // Bambu's "partial" sits between its "disabled" and "enabled".
  ensure_vertical_shell_thickness: { enabled: 'ensure_all', partial: 'ensure_moderate', disabled: 'ensure_moderate' },
  // The same organic tree supports, which the OrcaSlicer family calls "organic".
  support_style: { tree_organic: 'organic' },
  // Bambu's "Disabled" also ignores painted fuzzy skin; "none" is the nearest.
  fuzzy_skin: { disabled_fuzzy: 'none' },
  top_surface_pattern: SOLID_PATTERN,
  bottom_surface_pattern: SOLID_PATTERN,
  internal_solid_infill_pattern: SOLID_PATTERN,
  sparse_infill_pattern: { '2dlattice': 'lateral-lattice' },
  ironing_pattern: { ironingarchimedeanspiral: 'concentric' },
};
// Snapmaker Orca has Bambu's zig-zag family of sparse infills; Creality Print does not.
const ZIGZAG_FAMILY = { zigzag: 'zig-zag', crosszag: 'zig-zag', lockedzag: 'zig-zag' };
const SLICER_VALUE_TRANSLATIONS: Record<string, Translations> = {
  'Creality Print': {
    sparse_infill_pattern: { ...VALUE_TRANSLATIONS.sparse_infill_pattern, ...ZIGZAG_FAMILY },
    locked_skin_infill_pattern: ZIGZAG_FAMILY,
    locked_skeleton_infill_pattern: ZIGZAG_FAMILY,
  },
};

const MOTION_KEY = /speed|acceleration|jerk/;
const PLAIN_NUMBER = /^-?\d+(\.\d+)?$/;

/**
 * Decides which value wins for a speed, acceleration or jerk setting the creator changed.
 *
 * The creator tuned it for a Bambu machine; the target preset is what this printer is
 * known to handle. Taking the lower of the two keeps a creator's deliberate slow-down
 * (quality) but never drives the printer harder than its own preset does.
 *
 * TODO(you): this is the one policy worth a second opinion. Alternatives: always trust
 * the preset (return `preset`), or allow a margin above it (e.g. Math.min(source, preset * 1.2)).
 */
export function resolveMotionValue(source: number, preset: number): number {
  // 0 in a preset means "no limit" or "automatic", not a speed to stay under.
  if (preset === 0) return source;
  return Math.min(source, preset);
}

/** Gives a source value the scalar/array form the target uses for that key. */
function toShapeOf(value: ConfigValue, shape: ConfigValue): ConfigValue {
  const scalar = first(value);
  return Array.isArray(shape) ? shape.map(() => scalar) : scalar;
}

const mapValue = (value: ConfigValue, fn: (v: string) => string): ConfigValue =>
  Array.isArray(value) ? value.map(fn) : fn(value);

const sameValue = (a: ConfigValue | undefined, b: ConfigValue | undefined) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A filament's temperatures, fans and cooling, which the creator may keep instead of the
 * preset's. Pressure advance and flow limits stay with the preset: they belong to the hotend.
 */
export const CREATOR_FILAMENT_KEYS = [
  'nozzle_temperature',
  'nozzle_temperature_initial_layer',
  'chamber_temperature',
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
];

/**
 * The creator's value of a per-filament setting for one source filament. Newer Bambu projects
 * keep some lists per nozzle type, with `filament_self_index` naming each entry's filament;
 * the standard nozzle's entry is the one meant. "nil" means the project has no value of its own.
 */
export function sourceFilamentValue(source: Config, key: string, slot: number): string | undefined {
  const list = source[key];
  if (!Array.isArray(list)) return undefined;
  const count = [source.filament_settings_id ?? []].flat().length;
  const owners = [source.filament_self_index ?? []].flat();
  let index = slot - 1;
  if (owners.length > count && list.length === owners.length) {
    const variants = [source.filament_extruder_variant ?? []].flat();
    const entries = owners.flatMap((owner, i) => (owner === String(slot) ? [i] : []));
    index = entries.find((i) => variants[i] === 'Direct Drive Standard') ?? entries[0] ?? -1;
  } else if (list.length !== count) {
    return undefined;
  }
  const value = list[index];
  return value === undefined || value === '' || value === 'nil' ? undefined : value;
}

export interface BuiltSettings {
  settings: Config;
  process: ProcessChoice;
  applied: AppliedSetting[];
  skipped: { key: string; reason: Message }[];
}

export function buildSettings(
  source: Config,
  plan: FilamentPlan,
  target: Target,
  template: Config,
  referenceKeys: PrinterCatalog['referenceKeys'],
  warnings: Message[],
  filamentValues: FilamentValues = 'preset',
): BuiltSettings {
  const { printer, machineName, nozzle } = target;
  const machine = printer.machines[machineName];
  if (!machine) throw new Error(`No machine preset "${machineName}"`);
  const process = resolveProcess(source, target);
  const processPreset = printer.processes[process.name];
  if (!processPreset) throw new Error(`No process preset "${process.name}"`);
  const filamentPresets = plan.target.map((t) => printer.filaments[t.preset] ?? {});

  const machineKeys = new Set(Object.keys(machine));
  const filamentKeys = new Set(Object.values(printer.filaments).flatMap((p) => Object.keys(p)));
  for (const key of PRESET_BOOKKEEPING) filamentKeys.delete(key);

  const out: Config = structuredClone(template);
  // The template carries the choices of the printer it was saved for. Where this
  // printer's presets make no choice, drop the key so the slicer applies its default.
  const defined = new Set([...machineKeys, ...Object.keys(processPreset), ...filamentKeys]);
  const referenceFilamentKeys = new Set(referenceKeys.filament);
  for (const key of [...referenceKeys.machine, ...referenceKeys.process, ...referenceKeys.filament]) {
    if (!defined.has(key)) delete out[key];
  }

  const overlay = (preset: Config) => {
    for (const [key, value] of Object.entries(preset)) {
      if (key in template && !PRESET_BOOKKEEPING.has(key)) out[key] = structuredClone(value);
    }
  };
  overlay(machine);
  overlay(processPreset);

  out.printer_settings_id = machineName;
  out.print_settings_id = process.name;
  out.print_compatible_printers = [machineName];
  out.curr_bed_type = target.bedType ?? printer.defaultBedType;

  // A template may be saved with one filament or several; a list as long as its filaments is per filament.
  const templateFilaments = [template.filament_settings_id ?? []].flat().length || 1;
  const isPerFilament = (key: string) =>
    Array.isArray(template[key]) && (filamentKeys.has(key) || (key.startsWith('filament_') && template[key]!.length === templateFilaments));

  // --- process: start from the printer's preset, then re-apply what the creator changed ---
  const applied: AppliedSetting[] = [];
  const skipped: { key: string; reason: Message }[] = [];
  const creatorKeys = creatorProcessKeys(source);
  creatorKeys.add('layer_height');
  // Bambu defaults to tree supports and Creality to normal ones; keep the creator's kind.
  if (creatorKeys.has('enable_support')) creatorKeys.add('support_type');

  const minLayer = parseFloat(first(machine.min_layer_height));
  const maxLayer = parseFloat(first(machine.max_layer_height));

  for (const key of [...creatorKeys].sort()) {
    const sourceValue = source[key];
    const shape = template[key];
    if (sourceValue === undefined) continue;
    if (shape === undefined) {
      skipped.push({ key, reason: message('SKIPPED_UNKNOWN', { slicer: slicerName(printer) }) });
      continue;
    }
    // Undefined when the printer's preset leaves the setting at the slicer default.
    const presetValue = out[key];
    if (NEVER_FROM_SOURCE.has(key) || machineKeys.has(key) || isPerFilament(key) || key.startsWith('filament_')) {
      skipped.push({ key, reason: message('SKIPPED_NOT_PROCESS') });
      continue;
    }

    let note: Message | undefined;
    let value = toShapeOf(sourceValue, presetValue ?? shape);
    const translations = SLICER_VALUE_TRANSLATIONS[slicerName(printer)]?.[key] ?? VALUE_TRANSLATIONS[key];
    if (translations) value = mapValue(value, (v) => translations[v] ?? v);

    if (FILAMENT_REFERENCE_KEYS.includes(key)) {
      value = mapValue(value, (v) => String(plan.slotMap[Number(v)] ?? 0));
    } else if (key === 'layer_height') {
      const wanted = parseFloat(first(value));
      const clamped = Math.min(Math.max(wanted, minLayer), maxLayer);
      if (clamped !== wanted) {
        note = message('LAYER_OUT_OF_RANGE', { from: wanted, min: minLayer, max: maxLayer });
        warnings.push(message('LAYER_HEIGHT_CLAMPED', { from: wanted, to: clamped, nozzle, min: minLayer, max: maxLayer }));
        value = String(clamped);
      }
    } else if (presetValue !== undefined && MOTION_KEY.test(key) && PLAIN_NUMBER.test(first(value)) && PLAIN_NUMBER.test(first(presetValue))) {
      const wanted = parseFloat(first(value));
      const resolved = resolveMotionValue(wanted, parseFloat(first(presetValue)));
      if (resolved !== wanted) {
        note = message('SPEED_LIMITED', { from: wanted, to: resolved });
        value = mapValue(value, () => String(resolved));
      }
    }

    if (sameValue(value, presetValue)) continue;
    out[key] = value;
    applied.push({ key, value, preset: presetValue ?? '', ...(note ? { note } : {}) });
  }

  // A support filament is a real choice even when the creator's diff does not list it.
  for (const key of SUPPORT_FILAMENT_KEYS) {
    const slot = Number(first(source[key]));
    if (!creatorKeys.has(key) && slot > 0 && key in out) out[key] = String(plan.slotMap[slot] ?? 0);
  }

  // --- filaments: every per-filament array gets one entry per slot, from the printer's presets ---
  for (const key of Object.keys(template)) {
    if (!isPerFilament(key)) continue;
    // A filament setting this printer's presets never set stays at the slicer default.
    if (referenceFilamentKeys.has(key) && !filamentKeys.has(key)) continue;
    const fallback = first(template[key]);
    out[key] = filamentPresets.map((preset) => (key in preset ? first(preset[key]) : fallback));
  }
  const colours = plan.target.map((t) => t.colour);
  out.filament_settings_id = plan.target.map((t) => t.preset);
  out.filament_ids = filamentPresets.map((p) => first(p.filament_id));
  out.filament_colour = colours;
  if ('filament_multi_colors' in template) out.filament_multi_colors = colours;
  // Creality Print writes these; Snapmaker Orca does not, and it assigns toolheads itself.
  if ('filament_self_index' in template) out.filament_self_index = plan.target.map((t) => String(t.slot));
  if ('filament_map' in template) out.filament_map = plan.target.map(() => '1');
  const graph = filamentPresets[0]?.material_flow_temp_graph;
  if (graph !== undefined) out.material_flow_temp_graph = first(graph);

  const count = plan.target.length;
  out.flush_volumes_matrix = flushMatrix(source, plan);
  out.flush_volumes_vector = Array.from({ length: count * 2 }, () => first(template.flush_volumes_vector) || '140');
  out.flush_volumes_changed = '1';

  // A plate the user chose needs no remark; a silent swap to the default does.
  if (!target.bedType && first(source.curr_bed_type) && first(source.curr_bed_type) !== first(out.curr_bed_type)) {
    warnings.push(
      message('BED_TYPE_REPLACED', { source: first(source.curr_bed_type), target: first(out.curr_bed_type), printer: printer.name }),
    );
  }
  const sourceNozzle = first(source.nozzle_diameter);
  if (sourceNozzle && parseFloat(sourceNozzle) !== parseFloat(nozzle)) {
    warnings.push(message('NOZZLE_MISMATCH', { source: sourceNozzle, target: nozzle }));
  }

  // The creator's values replace the preset's; each filament lists what it changed.
  const changedByFilament: string[][] = plan.target.map(() => []);
  if (filamentValues === 'creator') {
    for (const key of CREATOR_FILAMENT_KEYS) {
      const presetValues = out[key];
      if (!Array.isArray(presetValues) || presetValues.length !== plan.target.length) continue;
      out[key] = presetValues.map((presetValue, i) => {
        const own = sourceFilamentValue(source, key, plan.target[i]!.sources[0]!);
        if (own === undefined || own === presetValue) return presetValue;
        changedByFilament[i]!.push(key);
        return own;
      });
    }
  }

  // [process, one entry per filament, printer]: what differs from the system presets.
  // The slicer replaces any value not listed here with its preset's when it opens the project.
  out.different_settings_to_system = [applied.map((a) => a.key).join(';'), ...changedByFilament.map((keys) => keys.join(';')), ''];

  const padded = printer.slicer?.minFilaments ?? 0;
  if (padded > count) padFilamentLists(out, count, padded, isPerFilament);

  return { settings: out, process, applied, skipped };
}

/**
 * Snapmaker Orca pads a project's filament lists to its toolheads on opening, with blank names
 * that version 2.4.1 then reports as customized presets (PresetBundle::validate_presets). Unused
 * slots that repeat the last filament avoid that; nothing on the plates prints with them.
 */
function padFilamentLists(out: Config, count: number, padded: number, isPerFilament: (key: string) => boolean) {
  const extra = padded - count;
  for (const [key, value] of Object.entries(out)) {
    if (Array.isArray(value) && value.length === count && isPerFilament(key)) out[key] = [...value, ...Array<string>(extra).fill(value[count - 1]!)];
  }
  const matrix = [out.flush_volumes_matrix ?? []].flat();
  out.flush_volumes_matrix = Array.from({ length: padded * padded }, (_, n) => {
    const [from, to] = [Math.floor(n / padded), n % padded];
    if (from === to) return '0';
    return from < count && to < count ? (matrix[from * count + to] ?? DEFAULT_FLUSH) : DEFAULT_FLUSH;
  });
  const vector = [out.flush_volumes_vector ?? []].flat();
  out.flush_volumes_vector = Array.from({ length: padded * 2 }, (_, i) => vector[i] ?? vector[0] ?? DEFAULT_FLUSH);
  const diff = [out.different_settings_to_system ?? []].flat();
  out.different_settings_to_system = [diff[0] ?? '', ...diff.slice(1, 1 + count), ...Array<string>(extra).fill(''), diff[diff.length - 1] ?? ''];
}

// Purge volume between two filaments the source knows nothing about.
const DEFAULT_FLUSH = '280';

/** Carries the creator's purge volumes over for the filaments that survived. */
function flushMatrix(source: Config, plan: FilamentPlan): string[] {
  const count = plan.target.length;
  if (count === 1) return ['0'];
  const sourceMatrix = [source.flush_volumes_matrix ?? []].flat();
  const sourceCount = plan.source.length;
  const usable = sourceMatrix.length >= sourceCount * sourceCount;

  const matrix: string[] = [];
  for (const from of plan.target) {
    for (const to of plan.target) {
      if (from.slot === to.slot) matrix.push('0');
      else matrix.push((usable && sourceMatrix[(from.sources[0]! - 1) * sourceCount + (to.sources[0]! - 1)]) || DEFAULT_FLUSH);
    }
  }
  return matrix;
}

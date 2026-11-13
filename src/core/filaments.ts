import { message, type Message } from './messages';
import {
  ConversionError,
  first,
  slicerName,
  worksWith,
  type Config,
  type FilamentFamily,
  type FilamentPlan,
  type OverflowPolicy,
  type SourceFilament,
  type Target,
  type TargetFilament,
} from './types';

/** Normalises "#rgb", "#RRGGBB" and "#RRGGBBAA" to "#RRGGBB". */
export function normalizeColour(colour: string): string {
  let hex = colour.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{3}$/.test(hex)) hex = [...hex].map((c) => c + c).join('');
  if (/^[0-9A-F]{8}$/.test(hex)) hex = hex.slice(0, 6);
  return /^[0-9A-F]{6}$/.test(hex) ? `#${hex}` : '#FFFFFF';
}

/** "Redmean" distance: cheap, and much closer to perceived difference than plain RGB. */
export function colourDistance(a: string, b: string): number {
  const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(normalizeColour(c).slice(i, i + 2), 16)) as [number, number, number];
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const meanRed = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + meanRed / 256) * dr * dr + 4 * dg * dg + (2 + (255 - meanRed) / 256) * db * db);
}

export function readSourceFilaments(source: Config, usedSlots: ReadonlySet<number>): SourceFilament[] {
  const names = [source.filament_settings_id ?? []].flat();
  const types = [source.filament_type ?? []].flat();
  const colours = [source.filament_colour ?? []].flat();
  const count = Math.max(names.length, types.length, colours.length, 1);
  return Array.from({ length: count }, (_, i) => ({
    slot: i + 1,
    name: names[i] ?? '',
    type: types[i] ?? 'PLA',
    colour: normalizeColour(colours[i] ?? '#FFFFFF'),
    used: usedSlots.has(i + 1),
  }));
}

type Material = 'PLA' | 'PLA-MATTE' | 'PLA-SILK' | 'PLA-CF' | 'PETG' | 'PETG-CF' | 'TPU' | 'ABS' | 'ASA';

// i7 preset names in order of preference; the first one that exists for the nozzle wins.
const CANDIDATES: Record<Material, string[]> = {
  PLA: ['Generic PLA', 'Hyper PLA'],
  'PLA-MATTE': ['CR-PLA Matte', 'Generic PLA', 'Hyper PLA'],
  'PLA-SILK': ['Generic PLA-Silk', 'CR-Silk', 'Generic PLA', 'Hyper PLA'],
  'PLA-CF': ['Generic PLA-CF', 'Hyper PLA-CF', 'Generic PLA', 'Hyper PLA'],
  PETG: ['Generic PETG', 'Hyper PETG'],
  'PETG-CF': ['Generic PETG-CF', 'Hyper PETG-CF', 'Generic PETG', 'Hyper PETG'],
  TPU: ['Generic TPU', 'HP-TPU'],
  ABS: ['Generic ABS', 'Hyper ABS'],
  ASA: ['Generic ASA', 'HP-ASA'],
};

function classify(name: string, type: string): Material | null {
  const material = type.toUpperCase();
  const label = name.toUpperCase();
  const isCarbon = /\bCF\b|-CF|CARBON/.test(`${material} ${label}`);
  if (/TPU|TPE/.test(material)) return 'TPU';
  if (/PETG|PCTG/.test(material)) return isCarbon ? 'PETG-CF' : 'PETG';
  if (material.startsWith('ABS')) return 'ABS';
  if (material.startsWith('ASA')) return 'ASA';
  if (material.startsWith('PLA')) {
    if (isCarbon) return 'PLA-CF';
    if (label.includes('SILK')) return 'PLA-SILK';
    if (label.includes('MATTE')) return 'PLA-MATTE';
    return 'PLA';
  }
  return null;
}

const isHyperLine = (name: string) => /^(Hyper|HP-)/.test(name);

export interface PresetChoice {
  preset: string;
  /** Set when the printer has no preset for the material and a stand-in was used. */
  warning?: Message;
}

/** "Generic PLA @Creality K2 0.4 nozzle" -> "Generic PLA" */
const baseName = (presetName: string) => presetName.split(' @')[0]!.trim();

export function pickFilamentPreset(
  filament: Pick<SourceFilament, 'name' | 'type'>,
  family: FilamentFamily,
  target: Target,
): PresetChoice {
  const { printer, machineName } = target;
  const fallback = first(printer.machines[machineName]?.default_filament_profile);
  // What this machine can use, by the name the preset has on every printer.
  const available = new Map<string, string>();
  for (const [name, preset] of Object.entries(printer.filaments)) {
    if (worksWith(preset, machineName)) available.set(baseName(name), name);
  }

  const material = classify(filament.name, filament.type);
  const wanted = [...(material ? CANDIDATES[material] : [])];
  if (family === 'hyper') wanted.sort((a, b) => Number(isHyperLine(b)) - Number(isHyperLine(a)));

  const found = wanted.map((base) => available.get(base)).find((name) => name !== undefined);
  if (found) return { preset: found };
  return {
    preset: fallback,
    warning: message('NO_FILAMENT_PRESET', {
      printer: printer.name,
      type: filament.type,
      name: filament.name || '-',
      nozzle: target.nozzle,
      fallback,
      slicer: slicerName(printer),
    }),
  };
}

interface Group {
  sources: number[];
  colour: string;
  type: string;
  preset: string;
}

// Colours decide what gets merged. A different preset of the same material (matte into
// basic) costs a little; a different material (PLA into PETG) is a last resort.
const OTHER_PRESET_PENALTY = 40;
const OTHER_MATERIAL_PENALTY = 10_000;

/**
 * Repeatedly joins the two most similar filaments until they fit the printer. With `plates`
 * (the filaments each plate prints with), one plate is one print: only filaments that share
 * a plate with too many are joined, and the project as a whole may keep more than `limit`.
 */
function mergeClosest(groups: Group[], limit: number, plates?: number[][]): { from: number; into: number }[] {
  const indexesOn = (plate: number[]) => groups.flatMap((g, i) => (g.sources.some((slot) => plate.includes(slot)) ? [i] : []));
  const crowded = () => (plates ? plates.map(indexesOn).filter((on) => on.length > limit) : groups.length > limit ? [groups.map((_, i) => i)] : []);
  for (let full = crowded(); full.length > 0; full = crowded()) {
    let best: [number, number] = [0, 1];
    let bestCost = Infinity;
    for (let a = 0; a < groups.length; a++) {
      for (let b = a + 1; b < groups.length; b++) {
        if (!full.some((on) => on.includes(a) && on.includes(b))) continue;
        const sameMaterial = groups[a]!.type.toUpperCase() === groups[b]!.type.toUpperCase();
        const penalty = groups[a]!.preset === groups[b]!.preset ? 0 : sameMaterial ? OTHER_PRESET_PENALTY : OTHER_MATERIAL_PENALTY;
        const cost = colourDistance(groups[a]!.colour, groups[b]!.colour) + penalty;
        if (cost < bestCost) [bestCost, best] = [cost, [a, b]];
      }
    }
    const [keep, drop] = best;
    const dropped = groups.splice(drop, 1)[0]!;
    groups[keep]!.sources.push(...dropped.sources);
  }
  // Read the result off the final groups, so a chain of merges is reported once.
  return groups.flatMap((g) => g.sources.slice(1).map((from) => ({ from, into: g.sources[0]! })));
}

export interface PlanOptions {
  family: FilamentFamily;
  overflow: OverflowPolicy;
  /** With 'keep': the extra filaments are no problem, so do not warn about them. */
  quietKeep?: boolean;
  /** The filaments each plate prints with, when overflow is counted per plate. */
  plates?: number[][];
}

export function planFilaments(
  source: SourceFilament[],
  options: PlanOptions,
  target: Target,
  warnings: Message[],
): FilamentPlan {
  let used = source.filter((f) => f.used);
  if (used.length === 0) used = source.slice(0, 1);

  const groups: Group[] = used.map((f) => {
    const choice = pickFilamentPreset(f, options.family, target);
    if (choice.warning) warnings.push(choice.warning);
    return { sources: [f.slot], colour: f.colour, type: f.type, preset: choice.preset };
  });

  const { slots } = target;
  const overflow = groups.length > slots;
  let merges: { from: number; into: number }[] = [];
  if (overflow && options.overflow !== 'keep') {
    const preview = groups.map((g) => ({ ...g, sources: [...g.sources] }));
    const suggested = mergeClosest(preview, slots, options.plates);
    if (options.overflow === 'stop') {
      throw new ConversionError('TOO_MANY_FILAMENTS', { count: groups.length, slots }, { used, suggestedMerges: suggested });
    }
    merges = mergeClosest(groups, slots, options.plates);
  }
  if (overflow && options.overflow === 'keep' && !options.quietKeep) {
    warnings.push(message('KEPT_TOO_MANY', { count: groups.length, slots, slicer: slicerName(target.printer) }));
  }

  const slotMap: Record<number, number> = {};
  const planned: TargetFilament[] = groups.map((g, i) => {
    for (const slot of g.sources) slotMap[slot] = i + 1;
    return { slot: i + 1, preset: g.preset, type: g.type, colour: g.colour, sources: g.sources };
  });
  return { source, target: planned, slotMap, merges, overflow };
}

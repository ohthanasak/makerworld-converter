import { message, type Message, type MessageParams } from './messages';

export type { Message, MessageCode, MessageParams } from './messages';

export type ConfigValue = string | string[];
export type Config = Record<string, ConfigValue>;

/** One printer's system presets, as written by scripts/build-presets.mjs. */
export interface PrinterBundle {
  id: string;
  /** Name shown to the user, e.g. "K2 Plus". */
  name: string;
  /** Ends converted file names, e.g. "K2Plus". */
  suffix: string;
  /** The slicer's own name for the printer, e.g. "Creality K2 Plus". */
  printerModel: string;
  defaultBedType: string;
  /** Nozzle size -> machine preset name. */
  nozzles: Record<string, string>;
  machines: Record<string, Config>;
  processes: Record<string, Config>;
  filaments: Record<string, Config>;
}

/** The Creality Print build the template project was saved with. */
export interface AppInfo {
  appVersion: string;
  appStage: string;
  profileVersion: string;
}

export interface PrinterInfo {
  id: string;
  name: string;
  nozzles: string[];
  defaultSlots: number;
}

export interface PrinterCatalog extends AppInfo {
  /** Keys the template's own presets set; see buildSettings for why they matter. */
  referenceKeys: { machine: string[]; process: string[]; filament: string[] };
  printers: PrinterInfo[];
}

/** A nozzle size as the presets spell it, e.g. "0.4". */
export type Nozzle = string;

/** What to do when one print needs more filaments than the printer has slots. */
export type OverflowPolicy = 'stop' | 'merge' | 'keep';

/** Which filament line a source filament is mapped onto when both exist. */
export type FilamentFamily = 'generic' | 'hyper';

export interface ConvertOptions {
  nozzle?: Nozzle;
  /** Filaments the printer can hold at once; one CFS holds four. */
  slots?: number;
  /** Build plate to select, by the slicer's name for it; the printer's default if unset. */
  bedType?: string;
  overflow?: OverflowPolicy;
  filamentFamily?: FilamentFamily;
  /**
   * The slot limit applies to one print, i.e. one plate. When true (default), a
   * project with many filaments is fine as long as no single plate needs too many.
   */
  countPerPlate?: boolean;
  /** Overrides the creation date written to the project; used by tests. */
  now?: Date;
}

/** One CFS unit holds four spools. */
export const DEFAULT_SLOTS = 4;

/** The printer configuration a conversion is aimed at. */
export interface Target {
  printer: PrinterBundle;
  nozzle: Nozzle;
  /** Name of the machine preset for that nozzle. */
  machineName: string;
  slots: number;
  /** Set when the user picked a build plate instead of taking the printer's default. */
  bedType?: string;
}

/** Build plates Creality Print knows, by the names it stores in a project. */
export const BED_TYPES = ['Cool Plate', 'High Temp Plate', 'Textured PEI Plate', 'Epoxy Resin Plate', 'Engineering Plate'] as const;

/** True when a process or filament preset is meant for the given machine preset. */
export const worksWith = (preset: Config, machineName: string) => [preset.compatible_printers ?? []].flat().includes(machineName);

export interface SourceFilament {
  /** 1-based index, as referenced by objects and painting. */
  slot: number;
  name: string;
  type: string;
  colour: string;
  used: boolean;
}

export interface TargetFilament {
  slot: number;
  preset: string;
  type: string;
  colour: string;
  /** Source slots printed with this filament; the first one supplied the colour. */
  sources: number[];
}

export interface FilamentPlan {
  source: SourceFilament[];
  target: TargetFilament[];
  /** Source slot -> target slot, for every used source slot. */
  slotMap: Record<number, number>;
  merges: { from: number; into: number }[];
  /** True when more filaments are used than the printer has slots. */
  overflow: boolean;
}

export interface AppliedSetting {
  key: string;
  value: ConfigValue;
  preset: ConfigValue;
  note?: Message;
}

export interface ConversionReport {
  source: { application: string; printer: string; process: string; nozzle: string; bed: string };
  target: { printer: string; process: string; processReason: Message };
  filaments: FilamentPlan;
  applied: AppliedSetting[];
  skipped: { key: string; reason: Message }[];
  plates: { count: number; itemsMoved: number };
  removedEntries: string[];
  /** Things worth knowing that need no action. */
  notes: Message[];
  warnings: Message[];
}

export type ConversionErrorCode =
  | 'NOT_3MF'
  | 'NO_PROJECT_SETTINGS'
  | 'TOO_MANY_FILAMENTS'
  | 'PAINT_REMAP_FAILED';

export class ConversionError extends Error {
  constructor(
    readonly code: ConversionErrorCode,
    readonly params: MessageParams = {},
    readonly details?: unknown,
  ) {
    super(message(code, params).text);
    this.name = 'ConversionError';
  }
}

export const first = (value: ConfigValue | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? '';

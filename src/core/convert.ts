import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import catalogJson from '../assets/printers.json';
import templateJson from '../assets/template.json';
import { planFilaments, readSourceFilaments } from './filaments';
import { measureBuildItems, type ItemBounds } from './geometry';
import {
  PLATE_GRID_FACTOR,
  applicationTag,
  bedFromPrintableArea,
  type Bed,
  componentFilesByObject,
  countPlates,
  crealityConfigXml,
  isDroppedEntry,
  objectsByPlate,
  platesWithObjects,
  readApplication,
  relocateBuildItems,
  rewriteLayerChanges,
  rewriteLayerRanges,
  rewriteModelSettings,
  setApplication,
  sliceInfoXml,
  slotsByObject,
  slotsInLayerRanges,
  slotsUsedInModelSettings,
  toolChangesByPlate,
} from './package';
import { message, type Message } from './messages';
import { paintStates, remapPaint } from './paint';
import { FILAMENT_REFERENCE_KEYS, SUPPORT_FILAMENT_KEYS, buildSettings, creatorProcessKeys } from './settings';
import {
  ConversionError,
  DEFAULT_SLOTS,
  first,
  slicerName,
  type Config,
  type ConversionReport,
  type ConvertOptions,
  type PrinterBundle,
  type PrinterCatalog,
  type SourceFilament,
  type Target,
} from './types';

export * from './types';
export { ENGLISH, fillTemplate } from './messages';

/** The printers this build can convert for; their presets are loaded separately. */
export const catalog = catalogJson as unknown as PrinterCatalog;
const template = templateJson as unknown as Config;

/** Settles which machine preset and how many slots a conversion is for. */
function resolveTarget(printer: PrinterBundle, options: ConvertOptions, warnings: Message[] = []): Target {
  const available = Object.keys(printer.nozzles);
  const wanted = options.nozzle ?? '0.4';
  const nozzle = wanted in printer.nozzles ? wanted : available.includes('0.4') ? '0.4' : available[0]!;
  if (nozzle !== wanted) warnings.push(message('NOZZLE_UNAVAILABLE', { printer: printer.name, wanted, used: nozzle }));
  const defaultSlots = printer.defaultSlots ?? catalog.printers.find((p) => p.id === printer.id)?.defaultSlots ?? DEFAULT_SLOTS;
  return {
    printer,
    nozzle,
    machineName: printer.nozzles[nozzle]!,
    slots: options.slots ?? defaultSlots,
    ...(options.bedType ? { bedType: options.bedType } : {}),
  };
}

const PROJECT_SETTINGS = 'Metadata/project_settings.config';
const MODEL_SETTINGS = 'Metadata/model_settings.config';
const SLICE_INFO = 'Metadata/slice_info.config';
const LAYER_CHANGES = 'Metadata/custom_gcode_per_layer.xml';
const LAYER_RANGES = 'Metadata/layer_config_ranges.xml';
const CREALITY_CONFIG = 'Metadata/creality.config';
const ROOT_MODEL = '3D/3dmodel.model';
const CONTENT_TYPES = '[Content_Types].xml';

const PAINT_ATTRIBUTE = /paint_color="([0-9A-Fa-f]*)"/g;
const isModel = (name: string) => /\.model$/i.test(name);
const isAlreadyCompressed = (name: string) => /\.(png|jpe?g|webp|gif)$/i.test(name);

interface Source {
  entries: Record<string, Uint8Array>;
  settings: Config;
  modelSettings: string;
  filaments: SourceFilament[];
  /** Filament numbers found in multi-material painting. */
  paintedSlots: Set<number>;
  /** Model files that contain painting, decoded once. */
  paintedModels: Map<string, string>;
  /** The most filaments any single plate prints with. */
  maxSlotsPerPlate: number;
  /** The filaments each plate prints with; missing when that cannot be worked out. */
  slotsPerPlate?: number[][];
}

function readSource(input: Uint8Array): Source {
  if (input.length < 4 || input[0] !== 0x50 || input[1] !== 0x4b) {
    throw new ConversionError('NOT_3MF');
  }
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(input);
  } catch (cause) {
    throw new ConversionError('NOT_3MF', {}, String(cause));
  }
  const rawSettings = entries[PROJECT_SETTINGS];
  if (!rawSettings) {
    throw new ConversionError('NO_PROJECT_SETTINGS');
  }
  const settings = JSON.parse(strFromU8(rawSettings)) as Config;
  const modelSettings = entries[MODEL_SETTINGS] ? strFromU8(entries[MODEL_SETTINGS]) : '';

  const used = slotsUsedInModelSettings(modelSettings);
  // Colours picked by height live in their own files, not on the objects.
  const toolChanges = toolChangesByPlate(entries[LAYER_CHANGES] ? strFromU8(entries[LAYER_CHANGES]) : '');
  const rangeSlots = slotsInLayerRanges(entries[LAYER_RANGES] ? strFromU8(entries[LAYER_RANGES]) : '');
  toolChanges.forEach((slots) => slots.forEach((slot) => used.add(slot)));
  rangeSlots.forEach((slot) => used.add(slot));
  const creatorKeys = creatorProcessKeys(settings);
  for (const key of FILAMENT_REFERENCE_KEYS) {
    const slot = Number(first(settings[key]));
    if (slot > 0 && (SUPPORT_FILAMENT_KEYS.includes(key) || creatorKeys.has(key))) used.add(slot);
  }

  const paintedSlots = new Set<number>();
  const paintedModels = new Map<string, string>();
  const paintedByFile = new Map<string, Set<number>>();
  let paintUnreadable = false;
  for (const [name, data] of Object.entries(entries)) {
    if (!isModel(name)) continue;
    const text = strFromU8(data);
    if (!text.includes('paint_color="')) continue;
    paintedModels.set(name, text);
    const inFile = new Set<number>();
    paintedByFile.set(name, inFile);
    // Most triangles share a handful of encodings, so decode each distinct one once.
    for (const encoded of new Set([...text.matchAll(PAINT_ATTRIBUTE)].map((m) => m[1]!))) {
      const states = paintStates(encoded);
      if (states) states.forEach((s) => s > 0 && inFile.add(s));
      else paintUnreadable = true;
    }
    inFile.forEach((slot) => paintedSlots.add(slot));
  }
  paintedSlots.forEach((slot) => used.add(slot));

  let filaments = readSourceFilaments(settings, used);
  // Painting we cannot read could use any filament, so none may be dropped.
  if (paintUnreadable) filaments = filaments.map((f) => ({ ...f, used: true }));

  // One plate is one print, and the CFS Lite only has to hold that plate's filaments.
  const usedTotal = Math.max(filaments.filter((f) => f.used).length, 1);
  let maxSlotsPerPlate = usedTotal;
  let slotsPerPlate: number[][] | undefined;
  const plates = platesWithObjects(modelSettings);
  if (plates.length > 0 && !paintUnreadable) {
    const objectSlots = slotsByObject(modelSettings);
    const objectFiles = componentFilesByObject(entries[ROOT_MODEL] ? strFromU8(entries[ROOT_MODEL]) : '');
    slotsPerPlate = plates.map((plate) => {
      const slots = new Set<number>();
      for (const id of plate.objects) {
        objectSlots.get(id)?.forEach((slot) => slots.add(slot));
        for (const file of objectFiles.get(id) ?? []) paintedByFile.get(file)?.forEach((slot) => slots.add(slot));
      }
      toolChanges.get(plate.id)?.forEach((slot) => slots.add(slot));
      // Painting in the root model and height ranges (which count objects by position, not
      // by id) cannot be tied to one plate here; count them everywhere.
      paintedByFile.get(ROOT_MODEL)?.forEach((slot) => slots.add(slot));
      rangeSlots.forEach((slot) => slots.add(slot));
      return [...slots];
    });
    maxSlotsPerPlate = Math.min(usedTotal, Math.max(...slotsPerPlate.map((slots) => Math.max(slots.length, 1))));
  }
  return { entries, settings, modelSettings, filaments, paintedSlots, paintedModels, maxSlotsPerPlate, ...(slotsPerPlate ? { slotsPerPlate } : {}) };
}

/** The filaments a project actually prints with, and the most any one plate needs. */
export function filamentUsage(input: Uint8Array): { used: number[]; maxPerPlate: number } {
  const source = readSource(input);
  return { used: source.filaments.filter((f) => f.used).map((f) => f.slot), maxPerPlate: source.maxSlotsPerPlate };
}

/** What overflow is counted against: each plate on its own, unless the user asked otherwise. */
const platesToFit = (source: Source, options: ConvertOptions) =>
  options.countPerPlate !== false && source.slotsPerPlate ? { plates: source.slotsPerPlate } : {};

export interface Analysis {
  application: string;
  printer: string;
  process: string;
  filaments: SourceFilament[];
  usedCount: number;
  /** Filaments the target printer holds at once. */
  slots: number;
  plateCount: number;
  /** The most filaments any single plate prints with. */
  maxPerPlate: number;
  /** True when the user has to choose what happens to the extra filaments. */
  needsOverflowDecision: boolean;
  /** What "merge" would do: each `from` filament is printed with `into` instead. */
  suggestedMerges: { from: number; into: number }[];
}

/** Looks at a project without converting it, so the UI can ask before it commits. */
export function analyze(input: Uint8Array, printer: PrinterBundle, options: ConvertOptions = {}): Analysis {
  const source = readSource(input);
  const target = resolveTarget(printer, options);
  const usedCount = Math.max(source.filaments.filter((f) => f.used).length, 1);
  const planOptions = { family: options.filamentFamily ?? 'generic', overflow: 'merge', ...platesToFit(source, options) } as const;
  return {
    slots: target.slots,
    suggestedMerges: planFilaments(source.filaments, planOptions, target, []).merges,
    application: readApplication(strFromU8(source.entries[ROOT_MODEL] ?? new Uint8Array())),
    printer: first(source.settings.printer_settings_id),
    process: first(source.settings.print_settings_id),
    filaments: source.filaments,
    usedCount,
    plateCount: countPlates(source.modelSettings),
    maxPerPlate: source.maxSlotsPerPlate,
    needsOverflowDecision: (options.countPerPlate === false ? usedCount : source.maxSlotsPerPlate) > target.slots,
  };
}

// Slicers accept parts that touch the edge; half a millimetre covers rounding in the file.
const SIZE_TOLERANCE = 0.5;

/**
 * Whether a part stays on the target bed once its plate has been moved there. Plates
 * are moved centre to centre, so what counts is the part's reach from its plate's centre.
 */
function fitsOnBed(item: ItemBounds, source: Bed, target: Bed): boolean {
  const column = Math.round((item.origin[0] - (source.minX + source.width / 2)) / (source.width * PLATE_GRID_FACTOR));
  const row = Math.round((source.minY + source.height / 2 - item.origin[1]) / (source.height * PLATE_GRID_FACTOR));
  const centreX = source.minX + source.width / 2 + column * source.width * PLATE_GRID_FACTOR;
  const centreY = source.minY + source.height / 2 - row * source.height * PLATE_GRID_FACTOR;
  const reachX = Math.max(centreX - item.min[0], item.max[0] - centreX);
  const reachY = Math.max(centreY - item.min[1], item.max[1] - centreY);
  return reachX <= target.width / 2 + SIZE_TOLERANCE && reachY <= target.height / 2 + SIZE_TOLERANCE;
}

export interface Conversion {
  data: Uint8Array;
  report: ConversionReport;
}

export function convert(input: Uint8Array, printer: PrinterBundle, options: ConvertOptions = {}): Conversion {
  const warnings: Message[] = [];
  const notes: Message[] = [];
  const source = readSource(input);
  const target = resolveTarget(printer, options, warnings);

  // More filaments than slots is fine when no single plate needs more than the slots.
  const platesFit = options.countPerPlate !== false && source.maxSlotsPerPlate <= target.slots;
  const plan = planFilaments(
    source.filaments,
    {
      family: options.filamentFamily ?? 'generic',
      overflow: platesFit ? 'keep' : (options.overflow ?? 'stop'),
      quietKeep: platesFit,
      ...platesToFit(source, options),
    },
    target,
    warnings,
  );
  // Merging per plate can leave more filaments than slots in the project, and that is fine too.
  const mergedPerPlate = plan.merges.length > 0 && plan.target.length > target.slots;
  if (plan.overflow && (platesFit || mergedPerPlate)) {
    notes.push(message('FITS_PER_PLATE', { count: plan.target.length, max: Math.min(source.maxSlotsPerPlate, target.slots) }));
  }
  if (plan.merges.length > 0) {
    const pairs = plan.merges.map((m) => `${m.from} into ${m.into}`).join(', ');
    warnings.push(message('MERGED_FILAMENTS', { slots: target.slots, pairs }));
  }

  const slicer = printer.slicer;
  const built = buildSettings(source.settings, plan, target, slicer?.template ?? template, slicer?.referenceKeys ?? catalog.referenceKeys, warnings, options.filamentValues);
  const sourceBed = bedFromPrintableArea(source.settings.printable_area);
  const targetBed = bedFromPrintableArea(built.settings.printable_area);
  const sourceHeight = parseFloat(first(source.settings.printable_height));
  const targetHeight = parseFloat(first(built.settings.printable_height));

  const rootModel = source.entries[ROOT_MODEL] ? strFromU8(source.entries[ROOT_MODEL]) : '';
  const sourceApplication = readApplication(rootModel);

  // Warn about size from the parts themselves; only when they cannot be measured, from
  // the fact that the source printer was bigger.
  const measured =
    sourceBed && targetBed
      ? measureBuildItems(rootModel, (path) => (source.entries[path] ? strFromU8(source.entries[path]) : undefined))
      : null;
  if (measured && sourceBed && targetBed) {
    const onPlates = new Set(objectsByPlate(source.modelSettings).flat());
    // Parts parked outside every plate are not going to be printed as they are.
    const placed = onPlates.size > 0 ? measured.filter((item) => onPlates.has(item.objectId)) : measured;

    const tallest = Math.max(0, ...placed.map((item) => item.max[2]));
    if (tallest > targetHeight + SIZE_TOLERANCE) {
      warnings.push(message('PART_TOO_TALL', { height: Math.round(tallest * 10) / 10, limit: targetHeight, printer: printer.name, slicer: slicerName(printer) }));
    }
    const overhanging = placed.filter((item) => !fitsOnBed(item, sourceBed, targetBed)).length;
    if (overhanging > 0) {
      warnings.push(
        message('PARTS_OUTSIDE_BED', { count: overhanging, bed: `${targetBed.width} x ${targetBed.height}`, printer: printer.name, slicer: slicerName(printer) }),
      );
    }
  } else {
    if (sourceBed && targetBed && (sourceBed.width > targetBed.width || sourceBed.height > targetBed.height)) {
      warnings.push(
        message('SOURCE_BED_LARGER', {
          sourceBed: `${sourceBed.width} x ${sourceBed.height}`,
          targetBed: `${targetBed.width} x ${targetBed.height}`,
          printer: printer.name,
        }),
      );
    }
    if (sourceHeight > targetHeight) {
      warnings.push(message('SOURCE_TALLER', { source: sourceHeight, target: targetHeight, printer: printer.name }));
    }
  }

  // --- rewrite the parts of the package that change ---
  const rewritten = new Map<string, string>();
  rewritten.set(PROJECT_SETTINGS, JSON.stringify(built.settings, null, 4));
  // Creality Print recognises its own projects by creality.config; other slicers have none.
  if (slicer) {
    rewritten.set(SLICE_INFO, slicer.sliceInfo);
  } else {
    rewritten.set(CREALITY_CONFIG, crealityConfigXml(catalog, options.now ?? new Date()));
    rewritten.set(SLICE_INFO, sliceInfoXml(catalog));
  }
  if (source.modelSettings) rewritten.set(MODEL_SETTINGS, rewriteModelSettings(source.modelSettings, plan.slotMap));
  const colourOfSlot = (slot: number) => plan.target.find((f) => f.slot === slot)?.colour;
  if (source.entries[LAYER_CHANGES]) rewritten.set(LAYER_CHANGES, rewriteLayerChanges(strFromU8(source.entries[LAYER_CHANGES]), plan.slotMap, colourOfSlot));
  if (source.entries[LAYER_RANGES]) rewritten.set(LAYER_RANGES, rewriteLayerRanges(strFromU8(source.entries[LAYER_RANGES]), plan.slotMap));

  const mapSlot = (slot: number) => plan.slotMap[slot] ?? slot;
  if ([...source.paintedSlots].some((slot) => mapSlot(slot) !== slot)) {
    for (const [name, text] of source.paintedModels) {
      const cache = new Map<string, string>();
      rewritten.set(
        name,
        text.replace(PAINT_ATTRIBUTE, (_all, encoded: string) => {
          let mapped = cache.get(encoded);
          if (mapped === undefined) {
            const result = remapPaint(encoded, mapSlot);
            if (result === null) {
              throw new ConversionError('PAINT_REMAP_FAILED', { file: name });
            }
            cache.set(encoded, (mapped = result));
          }
          return `paint_color="${mapped}"`;
        }),
      );
    }
  }

  let itemsMoved = 0;
  if (rootModel) {
    let xml = rewritten.get(ROOT_MODEL) ?? rootModel;
    if (sourceBed && targetBed) {
      const relocated = relocateBuildItems(xml, sourceBed, targetBed);
      xml = relocated.xml;
      itemsMoved = relocated.moved;
    }
    rewritten.set(ROOT_MODEL, setApplication(xml, slicer?.application ?? applicationTag(catalog)));
  }

  // --- write the package: content types first, as the 3MF container format expects ---
  const removedEntries: string[] = [];
  const output: Zippable = {};
  const add = (name: string) => {
    const text = rewritten.get(name);
    const data = text !== undefined ? strToU8(text) : source.entries[name];
    if (data) output[name] = [data, { level: isAlreadyCompressed(name) ? 0 : 6 }];
  };
  const names = Object.keys(source.entries).filter((name) => !name.includes('..') && !name.startsWith('/'));
  if (names.includes(CONTENT_TYPES)) add(CONTENT_TYPES);
  for (const name of names) {
    if (name === CONTENT_TYPES) continue;
    if (isDroppedEntry(name)) removedEntries.push(name);
    else add(name);
  }
  for (const name of rewritten.keys()) if (!(name in output)) add(name);

  const report: ConversionReport = {
    source: {
      application: sourceApplication,
      printer: first(source.settings.printer_settings_id),
      process: first(source.settings.print_settings_id),
      nozzle: first(source.settings.nozzle_diameter),
      bed: sourceBed ? `${sourceBed.width} x ${sourceBed.height}` : 'unknown',
    },
    target: {
      printer: first(built.settings.printer_settings_id),
      process: built.process.name,
      processReason: built.process.reason,
    },
    filaments: plan,
    applied: built.applied,
    skipped: built.skipped,
    plates: { count: countPlates(source.modelSettings), itemsMoved },
    removedEntries,
    notes,
    warnings,
  };
  return { data: zipSync(output), report };
}

const MAX_BASE_NAME = 180;

/** A name browsers and file systems accept. Thai and other scripts stay as they are. */
function safeBaseName(sourceName: string): string {
  const base = sourceName
    .replace(/\.3mf$/i, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_')
    .slice(0, MAX_BASE_NAME)
    .replace(/^[\s.~]+|[\s.]+$/g, '');
  if (!base) return 'project';
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base) ? `_${base}` : base;
}

/** "Model Name.3mf" -> "Model Name-K2Plus.3mf" */
export function outputFileName(sourceName: string, suffix: string): string {
  return `${safeBaseName(sourceName)}-${suffix}.3mf`;
}

/** For a file saved without changes, so its name should not suggest otherwise. */
export const unchangedFileName = (sourceName: string) => `${safeBaseName(sourceName)}.3mf`;

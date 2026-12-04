// The Snapmaker U1 target. Bambu projects go through the converter in src/core, with the
// presets of the installed Snapmaker Orca (src/assets/printers/snapmaker-u1.json). This file
// only recognises projects already saved for the U1, which are kept as they are.
import { strFromU8, unzipSync } from 'fflate';
import { filamentUsage } from '../core/convert';
import type { PrinterInfo } from '../core/types';

export const U1_PRINTER_ID = 'snapmaker-u1';

export const U1_PRINTER: PrinterInfo = {
  id: U1_PRINTER_ID,
  name: 'Snapmaker U1',
  nozzles: ['0.2', '0.4', '0.6', '0.8'],
  defaultSlots: 4,
};

/** The toolheads on a U1, and so the filaments one print can use. */
const U1_TOOLHEADS = 4;

export const isU1 = (printerId: string) => printerId === U1_PRINTER_ID;

export interface U1Filament {
  slot: number;
  colour: string;
  type: string;
  preset: string;
}

/** What the panel shows about a project already made for the U1. */
export interface U1Report {
  process: string;
  /** The nozzle the project is set up for. */
  nozzle: string;
  /** The nozzle in the user's settings, when it is not the project's. */
  otherNozzle?: string;
  filaments: U1Filament[];
  /** How many filaments the fullest plate needs, when that is more than the U1 has toolheads. */
  tooManyOnPlate?: number;
}

const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : value === undefined ? [] : [String(value)]);
const firstOf = (value: unknown) => listOf(value)[0] ?? '';

const PROJECT_SETTINGS = 'Metadata/project_settings.config';

/** The settings of a project already saved for the U1, or null for anything else. */
function nativeU1Settings(bytes: Uint8Array): Record<string, unknown> | null {
  try {
    const raw = unzipSync(bytes, { filter: (file) => file.name === PROJECT_SETTINGS })[PROJECT_SETTINGS];
    const settings = raw ? (JSON.parse(strFromU8(raw)) as Record<string, unknown>) : null;
    return settings && firstOf(settings.printer_model) === U1_PRINTER.name ? settings : null;
  } catch {
    // Not readable here: the converter reports what is wrong with the file.
    return null;
  }
}

function usageOf(bytes: Uint8Array) {
  try {
    return filamentUsage(bytes);
  } catch {
    return null;
  }
}

/** Turns a U1 project's settings into what the report shows. */
export function summarizeU1Settings(
  settings: Record<string, unknown>,
  usage: { used: number[]; maxPerPlate: number } | null = null,
): U1Report {
  const colours = listOf(settings.filament_colour);
  const types = listOf(settings.filament_type);
  const presets = listOf(settings.filament_settings_id);
  const all = colours.map((colour, index) => ({
    slot: index + 1,
    colour: colour.slice(0, 7),
    type: types[index] ?? '',
    preset: presets[index] ?? '',
  }));
  // The lists also hold filaments nothing prints with; they are not news.
  const used = usage?.used ?? [];
  const mostOnPlate = usage?.maxPerPlate ?? 0;
  return {
    process: firstOf(settings.print_settings_id),
    nozzle: firstOf(settings.nozzle_diameter),
    filaments: used.length > 0 ? all.filter((f) => used.includes(f.slot)) : all,
    ...(mostOnPlate > U1_TOOLHEADS ? { tooManyOnPlate: mostOnPlate } : {}),
  };
}

/**
 * A project already made for the U1, to be saved unchanged, with what the report shows; null
 * for any other. Converting it would only lose what its maker set up, and the earlier engine
 * that did so produced files Snapmaker Orca crashed on.
 */
export function keepNativeU1(bytes: Uint8Array, nozzle: string): { data: Uint8Array; report: U1Report } | null {
  const native = nativeU1Settings(bytes);
  if (!native) return null;
  const report = summarizeU1Settings(native, usageOf(bytes));
  return { data: bytes, report: report.nozzle === nozzle ? report : { ...report, otherNozzle: nozzle } };
}

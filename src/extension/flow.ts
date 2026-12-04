// The conversion flow shared by the MakerWorld button and the file converter page.
import {
  analyze,
  catalog,
  convert,
  outputFileName,
  slicerName,
  unchangedFileName,
  type Analysis,
  type ConversionReport,
  type OverflowPolicy,
  type PrinterBundle,
} from '../core/convert';
import type { DownloadReply, ToBackground } from './messages';
import { t } from './i18n';
import { loadSettings } from './storage';
import { U1_PRINTER, isU1, keepNativeU1, type U1Report } from './u1';

interface ConvertedFile {
  data: Uint8Array;
  fileName: string;
  printerName: string;
  /** Where the file is opened, e.g. "Creality Print". */
  slicerName: string;
}

/** 'core' converted the project; 'u1' is a project already made for the U1, saved unchanged. */
export type Converted = ConvertedFile & ({ engine: 'core'; report: ConversionReport } | { engine: 'u1'; report: U1Report });

/** Every printer offered in the settings. */
export const printers = [...catalog.printers, U1_PRINTER];

/** Printers whose converted files have been opened in their slicer and printed; see HANDOFF.md. */
export const TESTED_PRINTERS: ReadonlySet<string> = new Set(['sparkx-i7', U1_PRINTER.id]);

/** A printer's name as the lists show it, saying so when it has not been tested. */
export const printerLabel = (printer: { id: string; name: string }) =>
  TESTED_PRINTERS.has(printer.id) ? printer.name : t('printer.untested', { name: printer.name });

/** Asks the user what to do with a project that needs too many filaments; null cancels. */
export type OverflowPrompt = (analysis: Analysis) => Promise<OverflowPolicy | null>;

const bundles = new Map<string, Promise<PrinterBundle>>();

/** Presets of one printer; each is a separate file so only the chosen one is loaded. */
export function loadPrinter(id: string): Promise<PrinterBundle> {
  const known = printers.some((p) => p.id === id) ? id : catalog.printers[0]!.id;
  let bundle = bundles.get(known);
  if (!bundle) {
    bundle = fetch(chrome.runtime.getURL(`printers/${known}.json`)).then((response) => response.json() as Promise<PrinterBundle>);
    bundles.set(known, bundle);
  }
  return bundle;
}

/** Display name of the printer currently selected in the settings. */
export const printerName = (id: string) => (printers.find((p) => p.id === id) ?? printers[0]!).name;

/** The nozzle to use on a printer, which may not have presets for the one selected before. */
export function nozzleFor(printerId: string, wanted: string): string {
  const { nozzles } = printers.find((p) => p.id === printerId) ?? printers[0]!;
  return nozzles.includes(wanted) ? wanted : nozzles.includes('0.4') ? '0.4' : nozzles[0]!;
}

export async function convertWithPrompts(bytes: Uint8Array, sourceName: string, ask: OverflowPrompt): Promise<Converted | null> {
  const settings = await loadSettings();
  const u1 = isU1(settings.printer);
  // Converting a project already made for the U1 would only lose what its maker set up.
  const kept = u1 ? keepNativeU1(bytes, settings.nozzle) : null;
  if (kept) {
    return { engine: 'u1', ...kept, fileName: unchangedFileName(sourceName), printerName: U1_PRINTER.name, slicerName: 'Snapmaker Orca' };
  }
  const printer = await loadPrinter(settings.printer);
  const options = {
    nozzle: settings.nozzle,
    // The U1 always has its four toolheads, and the plate names are Creality Print's.
    ...(u1 ? {} : { slots: settings.slots }),
    ...(!u1 && settings.bedType !== 'default' ? { bedType: settings.bedType } : {}),
    filamentFamily: settings.filamentFamily,
    filamentValues: settings.filamentValues,
    countPerPlate: settings.overflowScope === 'plate',
  };

  let overflow: OverflowPolicy = settings.overflow === 'ask' ? 'stop' : settings.overflow;
  if (settings.overflow === 'ask') {
    const analysis = analyze(bytes, printer, options);
    if (analysis.needsOverflowDecision) {
      const choice = await ask(analysis);
      if (choice === null || choice === 'stop') return null;
      overflow = choice;
    }
  }

  const { data, report } = convert(bytes, printer, { ...options, overflow });
  return { engine: 'core', data, fileName: outputFileName(sourceName, printer.suffix), printerName: printer.name, slicerName: slicerName(printer), report };
}

/** Opens the settings page; content scripts have to ask the background worker to do it. */
export function openSettings(): void {
  const message: ToBackground = { type: 'open-options' };
  void chrome.runtime.sendMessage(message).catch(() => undefined);
}

/** Saves the converted project through the browser's download manager. */
export async function saveFile(data: Uint8Array, fileName: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([new Uint8Array(data)], { type: 'model/3mf' }));
  setTimeout(() => URL.revokeObjectURL(url), 60_000);

  const message: ToBackground = { type: 'download', url, filename: fileName };
  const reply = (await chrome.runtime.sendMessage(message).catch((error) => ({ ok: false, error: String(error) }))) as DownloadReply | undefined;
  if (reply?.ok) return;

  // The downloads API refused; a plain link still gets the file to the user.
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
}

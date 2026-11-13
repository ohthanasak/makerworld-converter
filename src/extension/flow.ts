// The conversion flow shared by the MakerWorld button and the file converter page.
import {
  analyze,
  catalog,
  convert,
  outputFileName,
  unchangedFileName,
  type Analysis,
  type ConversionReport,
  type OverflowPolicy,
  type PrinterBundle,
} from '../core/convert';
import type { DownloadReply, ToBackground } from './messages';
import { loadSettings } from './storage';
import { U1_PRINTER, convertForU1, isU1, type U1Machine, type U1Report } from './u1';

interface ConvertedFile {
  data: Uint8Array;
  fileName: string;
  printerName: string;
}

export type Converted = ConvertedFile & ({ engine: 'creality'; report: ConversionReport } | { engine: 'u1'; report: U1Report });

/** Every printer offered in the settings. */
export const printers = [...catalog.printers, U1_PRINTER];

/** Asks the user what to do with a project that needs too many filaments; null cancels. */
export type OverflowPrompt = (analysis: Analysis) => Promise<OverflowPolicy | null>;

const bundles = new Map<string, Promise<PrinterBundle>>();

/** Presets of one printer; each is a separate file so only the chosen one is loaded. */
export function loadPrinter(id: string): Promise<PrinterBundle> {
  const known = catalog.printers.some((p) => p.id === id) ? id : catalog.printers[0]!.id;
  let bundle = bundles.get(known);
  if (!bundle) {
    bundle = fetch(chrome.runtime.getURL(`printers/${known}.json`)).then((response) => response.json() as Promise<PrinterBundle>);
    bundles.set(known, bundle);
  }
  return bundle;
}

const loadU1Machine = () => fetch(chrome.runtime.getURL('assets/u1-machine.json')).then((response) => response.json() as Promise<U1Machine>);

/** Display name of the printer currently selected in the settings. */
export const printerName = (id: string) => (printers.find((p) => p.id === id) ?? printers[0]!).name;

/** The nozzle to use on a printer, which may not have presets for the one selected before. */
export function nozzleFor(printerId: string, wanted: string): string {
  const { nozzles } = printers.find((p) => p.id === printerId) ?? printers[0]!;
  return nozzles.includes(wanted) ? wanted : nozzles.includes('0.4') ? '0.4' : nozzles[0]!;
}

export async function convertWithPrompts(bytes: Uint8Array, sourceName: string, ask: OverflowPrompt): Promise<Converted | null> {
  const settings = await loadSettings();
  if (isU1(settings.printer)) {
    const { data, report } = await convertForU1(bytes, settings.nozzle, await loadU1Machine());
    const fileName = report.unchanged ? unchangedFileName(sourceName) : outputFileName(sourceName, 'U1');
    return { engine: 'u1', data, report, fileName, printerName: U1_PRINTER.name };
  }
  const printer = await loadPrinter(settings.printer);
  const options = {
    nozzle: settings.nozzle,
    slots: settings.slots,
    ...(settings.bedType !== 'default' ? { bedType: settings.bedType } : {}),
    filamentFamily: settings.filamentFamily,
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
  return { engine: 'creality', data, fileName: outputFileName(sourceName, printer.suffix), printerName: printer.name, report };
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

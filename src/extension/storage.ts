import type { FilamentFamily, FilamentValues, Nozzle, OverflowPolicy } from '../core/types';

export interface Settings {
  /** Id of the target printer, as listed in the printer catalog. */
  printer: string;
  nozzle: Nozzle;
  /** Filaments the printer can hold at once: 4 per CFS unit. */
  slots: number;
  /** 'default' takes the printer's own default plate; otherwise the slicer's name for a plate. */
  bedType: string;
  filamentFamily: FilamentFamily;
  /** Temperatures, fans and cooling from the printer's preset or from the creator's project. */
  filamentValues: FilamentValues;
  /** 'ask' shows the choice every time one print needs more filaments than there are slots. */
  overflow: OverflowPolicy | 'ask';
  /**
   * 'plate': only react when a single plate needs more filaments than there are slots.
   * 'project': react whenever the whole project does.
   */
  overflowScope: 'plate' | 'project';
  /** 'auto' follows the browser's language. */
  language: 'auto' | 'en' | 'th';
}

export const DEFAULT_SETTINGS: Settings = {
  printer: 'sparkx-i7',
  nozzle: '0.4',
  slots: 4,
  bedType: 'default',
  filamentFamily: 'generic',
  filamentValues: 'preset',
  overflow: 'ask',
  overflowScope: 'plate',
  language: 'auto',
};

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const settings = { ...DEFAULT_SETTINGS, ...stored } as Settings;
  // Values come back from a <select> as text.
  return { ...settings, slots: Number(settings.slots) || DEFAULT_SETTINGS.slots };
}

export const saveSettings = (settings: Partial<Settings>) => chrome.storage.sync.set(settings);

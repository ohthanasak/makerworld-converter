import { describe, expect, it } from 'vitest';
import { fallbackPrinter, nozzleFor, printerName, printers } from '../src/extension/flow';
import { DEFAULT_SETTINGS } from '../src/extension/storage';

describe('the printer list', () => {
  it('starts with the Snapmaker U1, then the Creality printers', () => {
    expect(printers[0]!.id).toBe('snapmaker-u1');
    expect(printers[1]!.id).toBe('sparkx-i7');
  });

  it('shows plain printer names', () => {
    for (const printer of printers) expect(printer.name).not.toMatch(/\(/);
  });

  it('falls back to the default printer, not the first listed, for a choice no longer offered', () => {
    expect(fallbackPrinter.id).toBe(DEFAULT_SETTINGS.printer);
    expect(printerName('a-printer-that-was-removed')).toBe('SPARKX i7');
    expect(nozzleFor('a-printer-that-was-removed', '0.6')).toBe('0.6');
  });
});

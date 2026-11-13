import { describe, expect, it } from 'vitest';
import { nozzleFor, printers } from '../src/extension/flow';

describe('nozzleFor', () => {
  it('keeps the nozzle when the printer has presets for it', () => {
    expect(nozzleFor('sparkx-i7', '0.6')).toBe('0.6');
    expect(nozzleFor('snapmaker-u1', '0.2')).toBe('0.2');
  });

  it('falls back to 0.4 when the printer has no presets for it', () => {
    // The SPARKX i8 only comes with 0.4.
    expect(nozzleFor('sparkx-i8', '0.6')).toBe('0.4');
  });

  it('treats an unknown printer as the first one, as the rest of the extension does', () => {
    expect(printers[0]!.nozzles).toContain(nozzleFor('no-such-printer', '9.9'));
  });

  it('gives every printer a nozzle it really has', () => {
    for (const printer of printers) expect(printer.nozzles).toContain(nozzleFor(printer.id, '9.9'));
  });
});

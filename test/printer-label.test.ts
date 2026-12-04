import { describe, expect, it } from 'vitest';
import { printerLabel, printers, TESTED_PRINTERS } from '../src/extension/flow';

describe('printers not tested yet', () => {
  it('are named as such, and the tested ones are not', () => {
    expect(printerLabel({ id: 'sparkx-i7', name: 'SPARKX i7' })).toBe('SPARKX i7');
    expect(printerLabel({ id: 'snapmaker-u1', name: 'Snapmaker U1' })).toBe('Snapmaker U1');
    // In whichever language the test runs in.
    expect(printerLabel({ id: 'k3', name: 'K3' })).toMatch(/^K3 \(.+\)$/);
  });

  it('only lists printers the extension offers', () => {
    for (const id of TESTED_PRINTERS) expect(printers.some((p) => p.id === id)).toBe(true);
  });
});

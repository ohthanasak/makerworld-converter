import { describe, expect, it } from 'vitest';
import { paintStates, remapPaint } from '../src/core/paint';

describe('paintStates', () => {
  it.each([
    ['', []],
    ['0', [0]],
    ['4', [1]],
    ['8', [2]],
    ['0C', [3]],
    ['1C', [4]],
    ['2FC', [20]],
    // One split node (2 children): filament 1 and filament 2.
    ['841', [1, 2]],
    // A split whose first child is split again.
    ['0C8411', [1, 2, 3]],
  ])('decodes %j', (encoded, expected) => {
    expect(paintStates(encoded)).toEqual(expected);
  });

  it('rejects strings with leftover or missing nodes', () => {
    expect(paintStates('44')).toBeNull();
    expect(paintStates('41')).toBeNull();
    expect(paintStates('C')).toBeNull();
    expect(paintStates('zz')).toBeNull();
  });
});

describe('remapPaint', () => {
  const identity = (s: number) => s;

  it.each(['4', '8', '0C', '1C', '2FC', '841', '0C8411'])('round-trips %j unchanged', (encoded) => {
    expect(remapPaint(encoded, identity)).toBe(encoded);
  });

  it('rewrites leaves and keeps the tree shape', () => {
    expect(remapPaint('841', (s) => (s === 2 ? 1 : s))).toBe('441');
  });

  it('grows and shrinks the encoding when a filament crosses the 3 boundary', () => {
    expect(remapPaint('1C', (s) => (s === 4 ? 2 : s))).toBe('8');
    expect(remapPaint('8', (s) => (s === 2 ? 4 : s))).toBe('1C');
    expect(remapPaint('4', () => 20)).toBe('2FC');
  });

  it('returns null for malformed input', () => {
    expect(remapPaint('44', identity)).toBeNull();
  });
});

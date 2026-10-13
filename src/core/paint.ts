// Multi-material painting is stored per triangle in a `paint_color` attribute: a hex
// string holding a small tree. Read from the END of the string, each nibble is a node:
//
//   low 2 bits = 0  -> leaf; high 2 bits are the filament (0 = unpainted, 1, 2).
//                      High bits 3 mean "3 or more": following nibbles are added on,
//                      and a nibble of 15 says another one follows.
//   low 2 bits = n  -> the triangle is split; n + 1 child nodes follow.
//
// So "4" is filament 1, "8" is filament 2, "0C" is filament 3 and "1C" is filament 4.

const SPLIT_MASK = 0b11;
const EXTENDED = 3;

function walk(encoded: string, mapState: (state: number) => number): { nibbles: number[]; states: number[] } | null {
  const input: number[] = [];
  for (let i = encoded.length - 1; i >= 0; i--) {
    const nibble = parseInt(encoded[i]!, 16);
    if (Number.isNaN(nibble)) return null;
    input.push(nibble);
  }

  const nibbles: number[] = [];
  const states: number[] = [];
  let pos = 0;
  // Nodes still to read; a split node adds its children to the count.
  let pending = 1;

  while (pending > 0) {
    const code = input[pos++];
    if (code === undefined) return null;
    pending--;

    const split = code & SPLIT_MASK;
    if (split !== 0) {
      nibbles.push(code);
      pending += split + 1;
      continue;
    }

    let state = code >> 2;
    if (state === EXTENDED) {
      let extra: number | undefined;
      do {
        extra = input[pos++];
        if (extra === undefined) return null;
        state += extra;
      } while (extra === 15);
    }
    states.push(state);

    const mapped = mapState(state);
    if (mapped < EXTENDED) {
      nibbles.push(mapped << 2);
    } else {
      nibbles.push(EXTENDED << 2);
      let rest = mapped - EXTENDED;
      for (; rest >= 15; rest -= 15) nibbles.push(15);
      nibbles.push(rest);
    }
  }

  return pos === input.length ? { nibbles, states } : null;
}

/** Filament numbers painted onto one triangle, or null if the string is not understood. */
export function paintStates(encoded: string): number[] | null {
  if (encoded === '') return [];
  return walk(encoded, (s) => s)?.states ?? null;
}

/** Rewrites the painted filament numbers; returns null if the string is not understood. */
export function remapPaint(encoded: string, mapState: (state: number) => number): string | null {
  if (encoded === '') return '';
  const result = walk(encoded, mapState);
  if (!result) return null;
  return result.nibbles
    .reverse()
    .map((n) => n.toString(16).toUpperCase())
    .join('');
}

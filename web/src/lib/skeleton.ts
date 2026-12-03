/** The shapes of loading placeholders (owner, 2026-12-03). Fixed, never random. */

const BARS = [45, 70, 55, 85, 62, 92, 50, 75];

/** Heights, in percent, of a placeholder bar chart. */
export const barHeights = (count: number): number[] =>
  Array.from({ length: count }, (_, i) => BARS[i % BARS.length]!);

/** Relative widths of a placeholder table's columns: the first, a name, is twice the others. */
export const columnWeights = (columns: number): number[] =>
  Array.from({ length: columns }, (_, i) => (i === 0 ? 2 : 1));

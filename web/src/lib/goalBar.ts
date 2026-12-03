/** How a notched bar shows a figure against its target (owner, 2026-11-29). */
export interface GoalBar {
  /** Notches filled up to the target. */
  reached: number;
  /** Notches filled past it. */
  over: number;
  /** Where the target sits along the bar, 0 to 1; null without a target. */
  targetAt: number | null;
}

/**
 * Short of the target, the bar ends at the target. Past it, the bar ends at the figure and the
 * target moves inside. Rounding never hides which side of the target the figure is on.
 */
export function goalBar(
  value: number,
  target: number | null,
  notches: number,
): GoalBar {
  if (target === null || target <= 0)
    return { reached: 0, over: 0, targetAt: null };
  const scale = Math.max(value, target);
  const targetAt = target / scale;
  const some = (n: number) => Math.max(1, n);
  if (value <= target) {
    if (value <= 0) return { reached: 0, over: 0, targetAt };
    const filled = some(Math.round((value / scale) * notches));
    return {
      reached: value < target ? Math.min(filled, notches - 1) : notches,
      over: 0,
      targetAt,
    };
  }
  const reached = Math.min(Math.round(targetAt * notches), notches - 1);
  return { reached, over: some(notches - reached), targetAt };
}

import { useSyncExternalStore } from "react";

/** A phone: narrower than Tailwind's `sm` breakpoint (640px). */
const QUERY = "(max-width: 639.98px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** True on a phone, so a chart can take a taller shape and tighter margins than on a desktop. */
export function useCompact(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/**
 * The aspect ratio a chart is drawn at. A desktop ratio such as "16 / 5" leaves a 300px-wide
 * phone with a sliver of a plot, so phones get at least this much height per width.
 */
export function compactAspect(aspectRatio: string, compact: boolean): string {
  if (!compact) return aspectRatio;
  const [w, h] = aspectRatio.split("/").map((n) => Number(n.trim()));
  return w / h > 1.4 ? "4 / 3" : aspectRatio;
}

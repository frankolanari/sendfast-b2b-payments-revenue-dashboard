import type { ReactNode } from "react";
import { goalBar } from "@/lib/goalBar";

const NOTCHES = 30;
/** Labels nearer than this share of the bar, in percent, can't sit side by side. */
const CROWDED = 30;

/** A label under a point on the bar, hung from the nearer side so it stays in the card. */
function Label({
  at,
  lower = false,
  children,
}: {
  at: number;
  lower?: boolean;
  children: ReactNode;
}) {
  const anchor =
    at > 66 ? "-translate-x-full" : at < 34 ? "" : "-translate-x-1/2";
  return (
    <span
      className={`absolute whitespace-nowrap text-xs font-medium text-foreground ${lower ? "top-5" : "top-0.5"} ${anchor}`}
      style={{ left: `${at}%` }}
    >
      {children}
    </span>
  );
}

/**
 * A notched bar with its target marked on it: filled up to the target in one colour, past it in
 * another. The target's amount is written under the marker.
 */
export function NotchedBar({
  value,
  target,
  targetLabel,
  endLabel,
  ariaLabel,
}: {
  value: number;
  target: number | null;
  /** The marker's text: "Target $2.8M". */
  targetLabel: string;
  /** Written under the point where the filled bar stops: "13%". */
  endLabel?: string;
  ariaLabel: string;
}) {
  const bar = goalBar(value, target, NOTCHES);
  const at = bar.targetAt === null ? null : bar.targetAt * 100;
  const end = ((bar.reached + bar.over) / NOTCHES) * 100;
  const showEnd = at !== null && endLabel !== undefined;
  // Two labels close together would overlap: the target's moves down a line.
  const crowded = showEnd && Math.abs(at - end) < CROWDED;
  return (
    <div role="img" aria-label={ariaLabel}>
      <div className="relative py-1">
        <div className="flex h-6 gap-1">
          {Array.from({ length: NOTCHES }, (_, i) => (
            <span
              key={i}
              className={`flex-1 rounded-sm ${
                i < bar.reached
                  ? "bg-chart-1"
                  : i < bar.reached + bar.over
                    ? "bg-(--status-good)"
                    : "bg-foreground/10"
              }`}
            />
          ))}
        </div>
        {at !== null && (
          <span
            className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
            style={{ left: `${at}%` }}
          />
        )}
      </div>
      <div className={`relative ${crowded ? "h-10" : "h-5"}`}>
        {showEnd && <Label at={end}>{endLabel}</Label>}
        {at !== null && (
          <Label at={at} lower={crowded}>
            {targetLabel}
          </Label>
        )}
      </div>
    </div>
  );
}

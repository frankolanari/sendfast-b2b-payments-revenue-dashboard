import { goalBar } from "@/lib/goalBar";

const NOTCHES = 30;

/**
 * A notched bar with its target marked on it: filled up to the target in one colour, past it in
 * another. The target's amount is written under the marker.
 */
export function NotchedBar({
  value,
  target,
  targetLabel,
  ariaLabel,
}: {
  value: number;
  target: number | null;
  /** The marker's text: "Target $2.8M". */
  targetLabel: string;
  ariaLabel: string;
}) {
  const bar = goalBar(value, target, NOTCHES);
  const at = bar.targetAt === null ? null : bar.targetAt * 100;
  // Keep the text inside the card: hang it from the side the marker is nearest.
  const anchor =
    at === null || at > 66
      ? "-translate-x-full"
      : at < 34
        ? ""
        : "-translate-x-1/2";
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
      <div className="relative h-5">
        {at !== null && (
          <span
            className={`absolute top-0.5 whitespace-nowrap text-xs font-medium text-foreground ${anchor}`}
            style={{ left: `${at}%` }}
          >
            {targetLabel}
          </span>
        )}
      </div>
    </div>
  );
}

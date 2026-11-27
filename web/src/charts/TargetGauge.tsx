import { Gauge } from "@/components/ui/charts/gauge";

const SIZE = 208; // px: fits a third-width card

/**
 * A figure against its goal on an arc (owner, 2026-11-27). The arc is full at `full`; the number
 * in the middle is the figure itself, so going past the goal still reads correctly.
 */
export function TargetGauge({
  value,
  full,
  caption,
  suffix,
  decimals = 0,
  color = "var(--chart-1)",
  ariaLabel,
}: {
  value: number;
  /** The value at which the arc is full. */
  full: number;
  caption: string;
  suffix: string;
  decimals?: number;
  color?: string;
  ariaLabel: string;
}) {
  return (
    // The kit's centre label is positioned against the gauge's host, which it leaves static.
    <div className="flex justify-center [&_.bk-gauge-host]:relative">
      <Gauge
        value={Math.min(100, Math.max(0, (value / full) * 100))}
        centerValue={value}
        suffix={suffix}
        defaultLabel={caption}
        formatOptions={{
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }}
        activeFill={color}
        width={SIZE}
        height={SIZE}
        ariaLabel={ariaLabel}
      />
    </div>
  );
}

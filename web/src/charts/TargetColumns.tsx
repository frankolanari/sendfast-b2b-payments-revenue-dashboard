import type { ReactNode } from "react";
import { currency } from "@/lib/format";
import { num } from "@/insights/common";

// The first part is money in; what follows is only expected.
const SHADE = [
  "var(--chart-1)",
  "color-mix(in oklab, var(--status-good) 60%, var(--card))",
];

function Column({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex w-14 flex-col items-center">
      <div className="flex h-24 w-full flex-col justify-end gap-0.5">
        {children}
      </div>
      <span className="mt-1.5 text-xs text-muted-foreground">{name}</span>
    </div>
  );
}

function Figure({
  color,
  name,
  value,
}: {
  color: string;
  name: string;
  value: number;
}) {
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-1.5">
      <span
        className="size-2.5 rounded-sm"
        style={{ background: color }}
        aria-hidden
      />
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="col-start-2 font-medium">{currency(value)}</dd>
    </div>
  );
}

/** Target beside forecast on one scale; the forecast stacked from its parts. */
export function TargetColumns({
  name,
  target,
  targetName,
  parts,
}: {
  name: string;
  target: number | null;
  targetName: string;
  parts: { label: string; value: number }[];
}) {
  const total = parts.reduce((a, p) => a + num(p.value), 0);
  const max = Math.max(1, total, target ?? 0);
  const height = (v: number) => `${(v / max) * 100}%`;
  return (
    <div
      role="img"
      aria-label={`${name}: ${target === null ? "no target" : `${targetName} ${currency(target)}`}; ${parts.map((p) => `${p.label} ${currency(p.value)}`).join(", ")}`}
    >
      <div className="flex gap-4">
        <div className="flex gap-3">
          <Column name={targetName}>
            <div
              className="rounded-sm"
              style={{
                height: height(target ?? 0),
                background: "var(--chart-neutral-bar)",
              }}
            />
          </Column>
          <Column name="Weighted forecast">
            {[...parts].reverse().map((p) => (
              <div
                key={p.label}
                title={`${p.label}: ${currency(p.value)}`}
                className="rounded-sm"
                style={{
                  height: height(p.value),
                  background: SHADE[parts.indexOf(p)],
                }}
              />
            ))}
          </Column>
        </div>
        <dl className="ml-auto flex flex-col justify-center gap-2 text-xs">
          {target !== null && (
            <Figure
              color="var(--chart-neutral-bar)"
              name={targetName}
              value={target}
            />
          )}
          {[...parts].reverse().map((p) => (
            <Figure
              key={p.label}
              color={SHADE[parts.indexOf(p)]!}
              name={p.label}
              value={p.value}
            />
          ))}
        </dl>
      </div>
    </div>
  );
}

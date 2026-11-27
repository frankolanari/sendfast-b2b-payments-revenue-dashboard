import { useState } from "react";
import { parameterContract } from "@/api/cards.generated";
import { SNAPSHOT } from "@/api/client";
import { useCard } from "@/api/useCard";
import { SelectBox, inputClass } from "@/components/Field";
import { cap } from "@/insights/common";
import { DEFAULT_BASIS, type FilterKey } from "@/state/filters";

export const FILTER_LABELS: Record<FilterKey, string> = {
  segment: "Segment",
  lead_source: "Lead source",
  owner_id: "Rep",
  corridor: "Corridor",
};

/** The choices each dimension filter offers, from the parameter contract or its value card. */
export function useFilterOptions(): Record<
  FilterKey,
  { value: string; label: string }[]
> {
  const reps = useCard("filter_reps", {});
  const corridors = useCard("filter_corridors", {});
  return {
    segment: parameterContract.segment.values.map((v) => ({
      value: v,
      label: cap(v),
    })),
    lead_source: parameterContract.lead_source.values.map((v) => ({
      value: v,
      label: cap(v),
    })),
    owner_id: (reps.data ?? []).map((r) => ({
      value: String(r.rep_id),
      label: String(r.rep_name),
    })),
    corridor: (corridors.data ?? []).map((r) => ({
      value: String(r.corridor),
      label: String(r.corridor),
    })),
  };
}

export function DimensionSelects({
  show,
  values,
  onChange,
  named = false,
}: {
  show: FilterKey[];
  values: Partial<Record<FilterKey, string>>;
  onChange: (key: FilterKey, value: string | undefined) => void;
  /** Give the controls form names (the page filter bar only: one of each on a page). */
  named?: boolean;
}) {
  const options = useFilterOptions();
  return show.map((k) => (
    <SelectBox
      key={k}
      name={named ? k : undefined}
      label={FILTER_LABELS[k]}
      value={values[k] ?? ""}
      options={[{ value: "", label: "All" }, ...options[k]]}
      onChange={(v) => onChange(k, v || undefined)}
      // The static demo holds one filter at a time.
      disabled={SNAPSHOT && !values[k] && show.some((other) => values[other])}
    />
  ));
}

/** What win rate, sales cycle and deal size rest on: the period, or the last N days of it. */
export function BasisSwitch({
  value = DEFAULT_BASIS,
  onChange,
}: {
  value?: string;
  onChange: (basis: string) => void;
}) {
  const byDays = value !== "period";
  const [typed, setTyped] = useState(byDays ? value : DEFAULT_BASIS);
  const choose = (on: boolean) =>
    `rounded-md px-3 py-1 text-sm ${on ? "bg-card font-medium shadow-sm" : "text-ink-secondary hover:text-foreground"}`;
  const commit = () => {
    if (/^[1-9]\d{0,3}$/.test(typed)) onChange(typed);
    else setTyped(byDays ? value : DEFAULT_BASIS);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">
        Win rate, cycle and deal size based on
      </span>
      <div
        className="flex items-center rounded-lg bg-foreground/5 p-0.5"
        role="group"
        aria-label="Win rate, cycle and deal size based on"
      >
        <button
          type="button"
          aria-pressed={!byDays}
          onClick={() => onChange("period")}
          className={choose(!byDays)}
        >
          Selected period
        </button>
        <button
          type="button"
          aria-pressed={byDays}
          onClick={() => onChange(typed)}
          className={choose(byDays)}
        >
          Last {byDays ? value : typed} days
        </button>
      </div>
      {byDays && !SNAPSHOT && (
        <input
          type="number"
          min={1}
          max={1095}
          aria-label="Number of days"
          className={`${inputClass} w-20`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
      )}
    </div>
  );
}

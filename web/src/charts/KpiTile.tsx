import type { CardSlug } from "@/api/cards.generated";
import { useCard } from "@/api/useCard";
import { Skeleton, Bone } from "@/components/Skeleton";
import type { CardParams } from "@/api/client";

/** One headline number (no chart): label, value, and what period it covers. */
export function KpiTile({
  slug,
  params,
  label,
  column,
  format,
  note,
  ignores,
  pick,
}: {
  slug: CardSlug;
  params: CardParams;
  label: string;
  column: string;
  format: (v: unknown) => string;
  /** What the figure covers; a function when it says something from the card's own row. */
  note?: string | ((row: Record<string, unknown>) => string);
  ignores?: string[];
  /** Choose the value from the card's rows (default: the first row's column). */
  pick?: (rows: Record<string, unknown>[]) => unknown;
}) {
  const q = useCard(slug, params);
  const text =
    typeof note === "function" ? q.data && note(q.data[0] ?? {}) : note;
  return (
    <div className="shadow-card rounded-xl border bg-card p-4 sm:p-5">
      <div className="text-sm text-muted-foreground">{label}</div>
      {/* No tabular-nums: Cal Sans makes the decimal point full-width under it. */}
      <div className="mt-3 font-display text-4xl tracking-tight">
        {q.isPending ? (
          <Skeleton>
            <Bone className="h-9 w-28" />
          </Skeleton>
        ) : q.isError ? (
          <span className="text-base text-destructive">Couldn't load</span>
        ) : (
          format(pick ? pick(q.data) : q.data[0]?.[column])
        )}
      </div>
      {text && <div className="mt-1 text-xs text-muted-foreground">{text}</div>}
      {ignores && ignores.length > 0 && (
        <div className="mt-1 text-xs text-brand-accent">
          Not affected by {ignores.join(", ")}
        </div>
      )}
    </div>
  );
}

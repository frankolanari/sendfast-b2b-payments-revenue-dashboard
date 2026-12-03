import type { CSSProperties, ReactNode } from "react";
import { barHeights, columnWeights } from "@/lib/skeleton";
import { cn } from "@/lib/utils";

/**
 * Loading placeholders (owner, 2026-12-03): grey shapes in the layout of what is coming, with a
 * soft light sweeping across (.skeleton in index.css), so a card keeps its shape while it loads
 * and nothing jumps when the data arrives.
 */

/** One grey shape. */
export function Bone({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={cn("skeleton block rounded-md", className)}
      style={style}
    />
  );
}

/**
 * A loading area. It is announced once, as "Loading"; the shapes inside are decoration. The
 * aria-busy and label are what the browser tests wait on.
 */
export function Skeleton({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading"
      className={className}
    >
      {children}
    </div>
  );
}

/** A chart: bars rising from a baseline. */
export function ChartBones({ bars = 8 }: { bars?: number }) {
  return (
    <div className="flex h-56 items-end gap-2 pt-4">
      {barHeights(bars).map((h, i) => (
        <Bone
          key={i}
          className="flex-1 rounded-b-none"
          style={{ height: `${h}%` }}
        />
      ))}
    </div>
  );
}

/** A table: a header row, then rows with a wide first column. */
export function TableBones({
  rows = 5,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  const weights = columnWeights(columns);
  return (
    <div>
      <div className="flex gap-4 pb-3">
        {weights.map((w, i) => (
          <Bone key={i} className="h-3" style={{ flex: w }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-4 border-t border-border/60 py-3.5">
          {weights.map((w, i) => (
            <Bone key={i} className="h-3.5" style={{ flex: w }} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A person's initials in a circle, tinted by a colour of their own (owner, 2026-12-02). */
const TINTS = [
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
];

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase())
    .slice(0, 2)
    .join("");

/** The same person keeps the same colour everywhere. */
export function tintOf(id: string): string {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length]!;
}

export function Avatar({
  id,
  name,
  size = "md",
}: {
  id: string;
  name: string;
  size?: "md" | "lg";
}) {
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-full font-semibold text-foreground ${size === "lg" ? "size-12 text-base" : "size-8 text-xs"}`}
      style={{
        background: `color-mix(in oklab, ${tintOf(id)} 35%, var(--card))`,
        boxShadow: `inset 0 0 0 1.5px ${tintOf(id)}`,
      }}
    >
      {initials(name)}
    </span>
  );
}

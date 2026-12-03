/**
 * Several values for one filter (owner, 2026-12-02). No value means All. Picking a value leaves
 * All; picking every value, or unpicking the last, returns to All. Values travel in the URL and to
 * the server as one comma list.
 */
export function toggle(
  chosen: string[],
  value: string,
  all: string[],
): string[] {
  const next = chosen.includes(value)
    ? chosen.filter((v) => v !== value)
    : [...chosen, value];
  if (next.length === all.length && all.every((v) => next.includes(v)))
    return [];
  return all.filter((v) => next.includes(v));
}

export const toParam = (chosen: string[]) =>
  chosen.length ? chosen.join(",") : undefined;

export const fromParam = (param: string | undefined) =>
  param ? param.split(",").filter(Boolean) : [];

/** "All", one name, two names, or the first name and how many more. */
export function summary(
  chosen: string[],
  label: (v: string) => string,
): string {
  if (!chosen.length) return "All";
  if (chosen.length <= 2) return chosen.map(label).join(", ");
  return `${label(chosen[0]!)} + ${chosen.length - 1} more`;
}

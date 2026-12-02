/** The dashboard is dark only (owner, 2026-12-02): no switch, nothing remembered. */
export function applyDark(doc: Document = document): void {
  doc.documentElement.classList.add("dark");
  doc.documentElement.style.colorScheme = "dark";
}

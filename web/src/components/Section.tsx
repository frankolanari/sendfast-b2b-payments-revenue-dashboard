import { useId, type ReactNode } from "react";

/** A titled part of a page: its cards read as one group. */
export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-10 first-of-type:mt-6">
      <h2 id={id} className="mb-3 font-display text-2xl tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}

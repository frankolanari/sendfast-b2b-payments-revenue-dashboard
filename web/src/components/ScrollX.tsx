import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Content that is wider than a phone (a flow, a matrix) scrolls sideways inside its card at a
 * readable size, instead of shrinking to nothing. A soft edge shows when there is more to see.
 */
export function ScrollX({
  minWidth,
  children,
  className = "",
}: {
  /** The narrowest the content stays readable, in px. */
  minWidth: number;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () =>
      setMore({
        left: el.scrollLeft > 4,
        right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
      });
    read();
    el.addEventListener("scroll", read, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      ro.disconnect();
    };
  }, []);
  return (
    <div className={`relative ${className}`}>
      <div ref={ref} className="overflow-x-auto overscroll-x-contain">
        <div style={{ minWidth }}>{children}</div>
      </div>
      {more.left && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-card to-transparent sm:hidden"
        />
      )}
      {more.right && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-card to-transparent sm:hidden"
        />
      )}
    </div>
  );
}

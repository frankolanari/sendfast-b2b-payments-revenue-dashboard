import { Maximize2, X } from "lucide-react";
import { Dialog } from "radix-ui";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { clickFiltered, closeFocus, openFocus } from "@/state/filters";

/** Things with a click of their own: clicking them never opens the card. */
const INTERACTIVE =
  "a, button, input, select, textarea, label, summary, [role=button], [data-keep-click]";

export interface Focus {
  /** True inside the focus window: show the filter, the data and the other controls. */
  open: boolean;
  /** The button for the card's header: expand in the grid, close in the window. */
  control: ReactNode;
}

const iconButton =
  "grid size-7 shrink-0 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground";

/**
 * A card that opens into a focus window (owner, 2026-11-30). In the grid it is clean; clicking it
 * enlarges it, and only there can it be filtered and its data read. Closing the window puts
 * everything back: nothing chosen inside it stays.
 */
export function FocusCard({
  name,
  className,
  narrow = false,
  onClose,
  children,
}: {
  name: string;
  className?: string;
  /** A single figure needs a small window, not a wide one. */
  narrow?: boolean;
  onClose?: () => void;
  children: (focus: Focus) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The card's place in the grid is held while it is in the window.
  const [height, setHeight] = useState(0);
  const place = useRef<HTMLElement>(null);
  const show = () => {
    setHeight(place.current?.offsetHeight ?? 0);
    openFocus();
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    closeFocus();
    onClose?.();
  };
  // Leaving the page with a window open must not leave its filter behind.
  useEffect(() => () => void (open && closeFocus()), [open]);

  const onClick = (e: MouseEvent<HTMLElement>) => {
    // Clicks inside popovers reach here through React; only the card's own count.
    if (!e.currentTarget.contains(e.target as Node)) return;
    if (clickFiltered() || window.getSelection()?.toString()) return;
    if ((e.target as Element).closest(INTERACTIVE)) return;
    show();
  };

  return (
    <>
      <section
        ref={place}
        className={cn(className, !open && "group cursor-zoom-in")}
        style={open ? { minHeight: height } : undefined}
        onClick={open ? undefined : onClick}
        aria-hidden={open || undefined}
      >
        {!open &&
          children({
            open: false,
            control: (
              <button
                type="button"
                onClick={show}
                aria-label={`Expand ${name}`}
                title="Expand"
                className={cn(
                  iconButton,
                  "opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100",
                )}
              >
                <Maximize2 className="size-3.5" aria-hidden />
              </button>
            ),
          })}
      </section>
      <Dialog.Root open={open} onOpenChange={(next) => !next && hide()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
          <Dialog.Content
            aria-describedby={undefined}
            className={cn(
              "fixed inset-x-3 top-1/2 z-40 mx-auto max-h-[calc(100dvh-1.5rem)] -translate-y-1/2 overflow-auto outline-none sm:inset-x-8",
              narrow ? "max-w-xl" : "max-w-6xl",
            )}
          >
            <Dialog.Title asChild>
              <span className="sr-only">{name}</span>
            </Dialog.Title>
            <section className={className}>
              {open &&
                children({
                  open: true,
                  control: (
                    <Dialog.Close className={iconButton} aria-label="Close">
                      <X className="size-4" aria-hidden />
                    </Dialog.Close>
                  ),
                })}
            </section>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

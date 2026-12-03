import { Maximize2, X } from "lucide-react";
import { Dialog } from "radix-ui";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { closeFocus, openFocus } from "@/state/filters";

const Focused = createContext(false);
/** True inside a card's focus window: only there does a chart click filter the chart. */
export const useFocused = () => useContext(Focused);

export interface Focus {
  /** True inside the focus window: show the filter, the data and the other controls. */
  open: boolean;
  /** The button for the card's header: expand in the grid, close in the window. */
  control: ReactNode;
}

const iconButton =
  "grid size-7 shrink-0 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground";

/**
 * A card that opens into a focus window (owner, 2026-11-30). In the grid it is clean; its expand
 * button, and nothing else, enlarges it (owner, 2026-12-01), and only there can it be filtered and
 * its data read. Closing the window puts everything back: nothing chosen inside it stays.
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

  return (
    <>
      <section
        ref={place}
        className={className}
        style={open ? { minHeight: height } : undefined}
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
                className={iconButton}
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
              <Focused.Provider value={true}>
                {open &&
                  children({
                    open: true,
                    control: (
                      <Dialog.Close className={iconButton} aria-label="Close">
                        <X className="size-4" aria-hidden />
                      </Dialog.Close>
                    ),
                  })}
              </Focused.Provider>
            </section>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}

/** Marks content as being in a window, so it may offer what cards don't (such as download). */
export function InWindow({ children }: { children: ReactNode }) {
  return <Focused.Provider value={true}>{children}</Focused.Provider>;
}

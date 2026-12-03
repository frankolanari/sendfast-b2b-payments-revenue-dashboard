import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import type { useCard } from "@/api/useCard";
import { InWindow } from "@/components/FocusCard";
import { Skeleton, TableBones } from "@/components/Skeleton";

/** A window for the records behind a figure, headed by the sum they make. */
export function ListDialog({
  title,
  working,
  note,
  query,
  onClose,
  children,
}: {
  title: string;
  working: string;
  note: string;
  query: Pick<ReturnType<typeof useCard>, "isPending" | "isError" | "error">;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className="shadow-card fixed inset-x-3 top-1/2 z-40 mx-auto flex max-h-[calc(100dvh-1.5rem)] max-w-5xl -translate-y-1/2 flex-col gap-3 overflow-auto rounded-xl border bg-card p-5 outline-none sm:inset-x-8"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-display text-xl tracking-tight">
                {title}
              </Dialog.Title>
              <p className="text-sm font-medium">{working}</p>
              <p className="text-xs text-muted-foreground">{note}</p>
            </div>
            <Dialog.Close
              aria-label="Close"
              className="grid size-7 place-items-center rounded-lg text-ink-secondary hover:bg-foreground/10 hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </Dialog.Close>
          </div>
          {query.isPending ? (
            <Skeleton className="py-2">
              <TableBones rows={7} columns={5} />
            </Skeleton>
          ) : query.isError ? (
            <p className="py-16 text-center text-sm text-destructive">
              {query.error instanceof Error
                ? query.error.message
                : "This list couldn't load. Try again later."}
            </p>
          ) : (
            <InWindow>{children}</InWindow>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

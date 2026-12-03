import { Check, ChevronDown } from "lucide-react";
import { Popover } from "radix-ui";
import { cn } from "@/lib/utils";
import { summary, toggle } from "@/lib/multiSelect";
import { inputClass } from "./Field";

/**
 * A filter that takes several values (owner, 2026-12-02): a box that opens a checklist with All at
 * the top. All clears the others; a value clears All; every value, or none, is All again.
 * `single` keeps one value at a time (the static demo holds one).
 */
export function MultiSelect({
  label,
  options,
  chosen,
  onChange,
  disabled,
  single = false,
}: {
  label: string;
  options: { value: string; label: string }[];
  chosen: string[];
  onChange: (chosen: string[]) => void;
  disabled?: boolean;
  single?: boolean;
}) {
  const values = options.map((o) => o.value);
  const nameOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const said = summary(chosen, nameOf);
  const pick = (v: string) =>
    onChange(single ? (chosen[0] === v ? [] : [v]) : toggle(chosen, v, values));
  const row =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none";
  const box = (on: boolean) => (
    <span
      aria-hidden
      className={`grid size-4 shrink-0 place-items-center rounded border ${on ? "border-foreground bg-foreground text-background" : "border-input"}`}
    >
      {on && <Check className="size-3" />}
    </span>
  );
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground" aria-hidden>
        {label}
      </span>
      <Popover.Root>
        <Popover.Trigger
          disabled={disabled}
          aria-label={`${label} filter: ${said}`}
          className={cn(
            inputClass,
            "inline-flex min-w-28 max-w-56 items-center justify-between gap-2 text-left",
          )}
        >
          <span className="truncate">{said}</span>
          <ChevronDown
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={4}
            className="glass z-50 max-h-80 w-60 overflow-auto rounded-lg p-1 shadow-lg"
          >
            <div role="group" aria-label={label}>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={!chosen.length}
                onClick={() => onChange([])}
                className={row}
              >
                {box(!chosen.length)}
                All
              </button>
              <div className="my-1 border-t" />
              {options.map((o) => {
                const on = chosen.includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => pick(o.value)}
                    className={row}
                  >
                    {box(on)}
                    <span className="truncate">{o.label}</span>
                  </button>
                );
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

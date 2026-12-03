import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 dark:bg-transparent [&>option]:bg-card";

/**
 * A drop-down with its arrow drawn inside the box, spaced like the text on the left (owner,
 * 2026-12-01: the browser's own arrow sat against the edge). Every drop-down uses it.
 */
export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative inline-flex max-w-full items-center">
      <select
        {...props}
        className={cn(inputClass, "appearance-none pr-8", className)}
      />
      <ChevronDown
        className="pointer-events-none absolute right-2.5 size-3.5 text-muted-foreground"
        aria-hidden
      />
    </span>
  );
}

/** A labelled form control, as every filter shows it. */
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

export function SelectBox({
  label,
  name,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  name?: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <Field label={label}>
      <Select
        name={name}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

import * as React from "react";

import { cn } from "./cn";

const fieldBase =
  "w-full rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] " +
  "bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)] placeholder:text-[var(--ui-text-subtle)] " +
  "transition-shadow focus:border-[var(--ui-brand)] focus:outline-none " +
  "focus:ring-4 focus:ring-[var(--ui-ring)] disabled:cursor-not-allowed disabled:bg-[var(--ui-surface-muted)] " +
  "disabled:text-[var(--ui-text-subtle)]";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(fieldBase, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(fieldBase, "min-h-[88px] py-2 leading-6", className)} {...props} />;
}

export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <select className={cn(fieldBase, "h-10 appearance-none pr-8", className)} {...props}>
      {children}
    </select>
  );
}

export function Label({
  htmlFor,
  required,
  children,
  className,
}: {
  htmlFor?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn("mb-1.5 block text-xs font-medium text-[var(--ui-text-muted)]", className)}
    >
      {children}
      {required ? (
        <span aria-hidden="true" className="ml-0.5 text-[var(--ui-danger)]">
          *
        </span>
      ) : null}
    </label>
  );
}

/**
 * Field = label + control + hint/error, wired with the ids screen readers need.
 * Pass an `id` and the error text is announced through aria-describedby.
 */
export function Field({
  id,
  label,
  hint,
  error,
  required,
  children,
  className,
}: {
  id: string;
  label?: string;
  hint?: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      {label ? (
        <Label htmlFor={id} required={required}>
          {label}
        </Label>
      ) : null}
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs font-medium text-[var(--ui-danger)]">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-[var(--ui-text-subtle)]">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type="checkbox"
      className={cn(
        "h-4 w-4 rounded border-[var(--ui-border-strong)] text-[var(--ui-brand)] " +
          "focus:ring-2 focus:ring-[var(--ui-ring)]",
        className,
      )}
      {...props}
    />
  );
}

export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  id: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand)]",
          checked ? "bg-[var(--ui-brand)]" : "bg-[var(--ui-border-strong)]",
        )}
      >
        <span
          className={cn(
            "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-6" : "translate-x-1",
          )}
        />
      </button>
      <label htmlFor={id} className="cursor-pointer text-sm text-[var(--ui-text)]">
        {label}
      </label>
    </div>
  );
}

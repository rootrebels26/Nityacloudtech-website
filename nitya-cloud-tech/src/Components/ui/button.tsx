import * as React from "react";

import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-[var(--ui-radius-sm)] font-medium " +
  "transition-colors duration-150 disabled:pointer-events-none disabled:opacity-55 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand)] " +
  "select-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary:
    "bg-[var(--ui-brand)] text-[#ffffff] shadow-[var(--ui-shadow-sm)] hover:bg-[var(--ui-brand-hover)]",
  secondary:
    "border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] text-[var(--ui-text)] " +
    "hover:bg-[var(--ui-surface-muted)]",
  ghost: "text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]",
  danger: "bg-[var(--ui-danger)] text-[#ffffff] hover:brightness-110",
  subtle:
    "bg-[var(--ui-brand-soft)] text-[var(--ui-brand)] hover:bg-[#e3e6fd]",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
};

export function buttonClasses(options: {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  className?: string;
} = {}): string {
  const { variant = "primary", size = "md", block, className } = options;
  return cn(base, variants[variant], sizes[size], block && "w-full", className);
}

export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
};

export function Button({
  variant,
  size,
  block,
  loading,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={buttonClasses({ variant, size, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: React.ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-[var(--ui-radius-sm)] " +
          "text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-muted)] " +
          "hover:text-[var(--ui-text)] focus-visible:outline-2 focus-visible:outline-offset-2 " +
          "focus-visible:outline-[var(--ui-brand)]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "ui-spin inline-block h-4 w-4 rounded-full border-2 border-current border-t-transparent",
        className,
      )}
    />
  );
}

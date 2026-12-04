import * as React from "react";

import { cn } from "./cn";

/* ------------------------------------------------------------------ surfaces */
export function Card({
  className,
  padded = true,
  children,
  ...props
}: React.ComponentProps<"div"> & { padded?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] " +
          "shadow-[var(--ui-shadow-sm)]",
        padded && "p-5",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-[var(--ui-text)]">{title}</h2>
        {description ? (
          <p className="mt-1 text-xs text-[var(--ui-text-subtle)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* --------------------------------------------------------------------- badges */
type Tone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] border-[var(--ui-border)]",
  brand: "bg-[var(--ui-brand-soft)] text-[var(--ui-brand)] border-transparent",
  success: "bg-[var(--ui-success-soft)] text-[var(--ui-success)] border-transparent",
  warning: "bg-[var(--ui-warning-soft)] text-[var(--ui-warning)] border-transparent",
  danger: "bg-[var(--ui-danger-soft)] text-[var(--ui-danger)] border-transparent",
  info: "bg-[#e6f6fa] text-[var(--ui-accent)] border-transparent",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/* ---------------------------------------------------------------------- alert */
export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  const map = {
    info: "border-[#cfe9f2] bg-[#f2fafd] text-[#0e7490]",
    success: "border-[#c9e9d5] bg-[var(--ui-success-soft)] text-[var(--ui-success)]",
    warning: "border-[#f2ddbd] bg-[var(--ui-warning-soft)] text-[var(--ui-warning)]",
    danger: "border-[#f3cfcf] bg-[var(--ui-danger-soft)] text-[var(--ui-danger)]",
  } as const;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("rounded-[var(--ui-radius-sm)] border px-3.5 py-3 text-xs", map[tone], className)}
    >
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      {children}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ avatar */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ui-brand-soft)] " +
          "text-xs font-semibold text-[var(--ui-brand)]",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn("border-0 border-t border-[var(--ui-border)]", className)} />;
}

/* ------------------------------------------------------------------ feedback */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("ui-skeleton h-4 w-full", className)} />;
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading data">
      <Skeleton className="h-8" />
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} className="h-11" />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--ui-radius)] border border-dashed border-[var(--ui-border-strong)] bg-[var(--ui-surface-muted)] px-6 py-12 text-center">
      {icon ? (
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ui-surface)] text-[var(--ui-text-subtle)] shadow-[var(--ui-shadow-sm)]">
          {icon}
        </span>
      ) : null}
      <p className="text-sm font-semibold text-[var(--ui-text)]">{title}</p>
      {description ? (
        <p className="mt-1 max-w-sm text-xs text-[var(--ui-text-subtle)]">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Alert
      tone="danger"
      title={title}
      action={
        onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="text-xs font-semibold underline underline-offset-2"
          >
            Try again
          </button>
        ) : null
      }
    >
      {description ?? "The request could not be completed. Please retry."}
    </Alert>
  );
}

export function ProgressBar({
  value,
  label,
  tone = "brand",
}: {
  value: number;
  label?: string;
  tone?: "brand" | "success" | "warning";
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const color =
    tone === "success" ? "var(--ui-success)" : tone === "warning" ? "var(--ui-warning)" : "var(--ui-brand)";
  return (
    <div>
      {label ? (
        <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--ui-text-muted)]">
          <span>{label}</span>
          <span className="font-semibold text-[var(--ui-text)]">{clamped}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--ui-surface-muted)]"
      >
        <div
          className="h-full rounded-full transition-[width] duration-300"
          style={{ width: `${clamped}%`, background: color }}
        />
      </div>
    </div>
  );
}

export function StatCard({
  label,
  value,
  delta,
  hint,
  icon,
}: {
  label: string;
  value: React.ReactNode;
  delta?: string;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--ui-text-muted)]">{label}</p>
        <p className="mt-1.5 truncate text-2xl font-semibold tracking-tight text-[var(--ui-text)]">
          {value}
        </p>
        {delta ? <p className="mt-1 text-[11px] text-[var(--ui-success)]">{delta}</p> : null}
        {hint ? <p className="mt-1 text-[11px] text-[var(--ui-text-subtle)]">{hint}</p> : null}
      </div>
      {icon ? (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--ui-radius-sm)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand)]">
          {icon}
        </span>
      ) : null}
    </Card>
  );
}


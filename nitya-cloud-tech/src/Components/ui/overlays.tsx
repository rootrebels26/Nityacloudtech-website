"use client";

import * as React from "react";

import { Button, IconButton } from "./button";
import { cn } from "./cn";

function useLockBody(active: boolean) {
  React.useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

function useEscape(active: boolean, onClose: () => void) {
  React.useEffect(() => {
    if (!active) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [active, onClose]);
}

/** Accessible modal: labelled, focus-managed, Esc/backdrop closes, scroll locked. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const panel = React.useRef<HTMLDivElement | null>(null);
  const restoreTo = React.useRef<HTMLElement | null>(null);

  useLockBody(open);
  useEscape(open, onClose);

  React.useEffect(() => {
    if (!open) return;
    restoreTo.current = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => panel.current?.focus(), 20);
    return () => {
      window.clearTimeout(timer);
      restoreTo.current?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const width = size === "sm" ? "max-w-sm" : size === "lg" ? "max-w-2xl" : "max-w-lg";

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-[#0b1526]/45" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "ui-rise relative w-full rounded-t-[var(--ui-radius-lg)] bg-[var(--ui-surface)] " +
            "shadow-[var(--ui-shadow-lg)] sm:rounded-[var(--ui-radius-lg)]",
          width,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--ui-border)] p-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--ui-text)]">{title}</h2>
            {description ? (
              <p className="mt-1 text-xs text-[var(--ui-text-muted)]">{description}</p>
            ) : null}
          </div>
          <IconButton label="Close dialog" onClick={onClose}>
            ✕
          </IconButton>
        </div>
        {children ? <div className="max-h-[65vh] overflow-y-auto p-4">{children}</div> : null}
        {footer ? (
          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--ui-border)] p-4">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Destructive-action confirmation (never uses window.confirm). */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "danger",
  loading,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "danger" | "brand";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}

/** Right-hand drawer used for mobile navigation and filters. */
export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useLockBody(open);
  useEscape(open, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[75] lg:hidden">
      <div className="absolute inset-0 bg-[#0b1526]/45" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="ui-rise absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col bg-[var(--ui-surface)] shadow-[var(--ui-shadow-lg)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--ui-border)] px-4 py-3">
          <p className="text-sm font-semibold text-[var(--ui-text)]">{title}</p>
          <IconButton label="Close menu" onClick={onClose}>
            ✕
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto p-3">{children}</div>
        {footer ? (
          <div className="border-t border-[var(--ui-border)] p-3">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

/** Click-outside dropdown used for the profile menu and row actions. */
export function DropdownMenu({
  trigger,
  children,
  align = "right",
  label,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
  align?: "left" | "right";
  label: string;
}) {
  const [open, setOpen] = React.useState(false);
  const container = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (container.current && !container.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={container} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center rounded-[var(--ui-radius-sm)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ui-brand)]"
      >
        {trigger}
      </button>
      {open ? (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            "ui-rise absolute z-50 mt-2 min-w-[190px] rounded-[var(--ui-radius-sm)] border " +
              "border-[var(--ui-border)] bg-[var(--ui-surface)] p-1 shadow-[var(--ui-shadow)]",
            align === "right" ? "right-0" : "left-0",
          )}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  ...props
}: React.ComponentProps<"button"> & { icon?: React.ReactNode }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-left text-xs text-[var(--ui-text-muted)] transition-colors hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]"
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}


import * as React from "react";

import { buttonClasses } from "./button";
import { cn } from "./cn";

export function TableContainer({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "overflow-x-auto rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)]",
        className,
      )}
    >
      <table className="w-full min-w-[680px] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return <thead className="bg-[var(--ui-surface-muted)]">{children}</thead>;
}

export function TBody({ children }: { children: React.ReactNode }) {
  return <tbody className="divide-y divide-[var(--ui-border)]">{children}</tbody>;
}

export function TR({
  className,
  children,
  ...props
}: React.ComponentProps<"tr">) {
  return (
    <tr className={cn("transition-colors hover:bg-[var(--ui-surface-muted)]", className)} {...props}>
      {children}
    </tr>
  );
}

export function TH({
  className,
  children,
  ...props
}: React.ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "whitespace-nowrap px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--ui-text-subtle)]",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function TD({
  className,
  children,
  ...props
}: React.ComponentProps<"td">) {
  return (
    <td className={cn("px-4 py-3 align-middle text-[var(--ui-text)]", className)} {...props}>
      {children}
    </td>
  );
}

export function Pagination({
  page,
  pageCount,
  onPage,
  total,
  pageSize,
}: {
  page: number;
  pageCount: number;
  onPage: (page: number) => void;
  total?: number;
  pageSize?: number;
}) {
  if (pageCount <= 1) return null;
  const from = total && pageSize ? (page - 1) * pageSize + 1 : null;
  const to = total && pageSize ? Math.min(total, page * pageSize) : null;

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3 pt-4 text-xs text-[var(--ui-text-muted)]"
    >
      <p>
        {from && to && total ? `${from}–${to} of ${total}` : `Page ${page} of ${pageCount}`}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          Previous
        </button>
        <span className="px-2 font-medium text-[var(--ui-text)]">
          {page} / {pageCount}
        </span>
        <button
          type="button"
          onClick={() => onPage(page + 1)}
          disabled={page >= pageCount}
          className={buttonClasses({ variant: "secondary", size: "sm" })}
        >
          Next
        </button>
      </div>
    </nav>
  );
}

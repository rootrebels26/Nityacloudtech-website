"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";

import { Badge, Button, Card, CardHeader, Input, useToast } from "@/Components/ui";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

type Order = {
  order_ref: string;
  status: string;
  total: number;
  discount: number;
  source: string;
  created_at: string;
  paid_at: string | null;
  customer: string | null;
  email: string | null;
  phone: string | null;
  items: string[];
};

const STATUSES = ["", "paid", "pending", "failed", "refunded", "partially_refunded"];

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [status, setStatus] = useState("");
  const path = status ? `orders?status=${status}&limit=100` : "orders?limit=100";
  const { data, error, loading, reload } = useAdminApi<{ items: Order[]; count: number }>(
    path,
    [status],
  );

  const [refundOrder, setRefundOrder] = useState<Order | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [revokeAccess, setRevokeAccess] = useState(true);
  const [refundBusy, setRefundBusy] = useState(false);

  const submitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrder) return;
    setRefundBusy(true);
    const res = await adminRequest(`erp/orders/${refundOrder.order_ref}/refund`, "POST", {
      amount_inr: Number(refundAmount),
      reason: refundReason.trim(),
      revoke_access: revokeAccess,
    });
    setRefundBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Refund failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: `Refund recorded for ${refundOrder.order_ref}` });
    setRefundOrder(null);
    setRefundAmount("");
    setRefundReason("");
    await reload();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Payments, Orders &amp; Refunds
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Verified Razorpay, coupon-free, and admin orders with auditable refund management.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
          >
            {STATUSES.map((value) => (
              <option key={value || "all"} value={value}>
                {value || "All statuses"}
              </option>
            ))}
          </select>
          <Button size="sm" variant="secondary" onClick={() => void reload()}>
            Refresh
          </Button>
        </div>
      </header>

      {refundOrder ? (
        <Card className="border-amber-500/40 space-y-3">
          <CardHeader
            title={`Issue Refund · ${refundOrder.order_ref}`}
            description={`Order total: ${inr(refundOrder.total)} · Customer: ${refundOrder.email || "Guest"}`}
            actions={
              <Button size="sm" variant="secondary" onClick={() => setRefundOrder(null)}>
                Cancel
              </Button>
            }
          />
          <form onSubmit={submitRefund} className="grid gap-3 sm:grid-cols-3">
            <Input
              required
              type="number"
              step="0.01"
              min="1"
              max={refundOrder.total}
              placeholder="Refund amount (INR)"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
            <Input
              required
              minLength={3}
              placeholder="Refund reason (mandatory)"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs text-[var(--ui-text)]">
                <input
                  type="checkbox"
                  checked={revokeAccess}
                  onChange={(e) => setRevokeAccess(e.target.checked)}
                />
                Revoke access if full
              </label>
              <Button type="submit" size="sm" variant="danger" loading={refundBusy}>
                Confirm Refund
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      {loading ? <p className="text-sm text-[var(--ui-text-muted)]">Loading orders…</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      {data ? (
        <>
          <p className="text-xs text-[var(--ui-text-muted)]">{data.count} order(s)</p>
          <div className="overflow-x-auto rounded-2xl border border-[var(--ui-border)]">
            <table className="min-w-full text-sm">
              <thead className="bg-[var(--ui-surface-2)] text-left text-xs uppercase text-[var(--ui-text-muted)]">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ui-border)]">
                {data.items.map((order) => (
                  <tr key={order.order_ref} className="hover:bg-[var(--ui-surface-2)]/50">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs text-[var(--ui-text)]">{order.order_ref}</p>
                      <p className="text-[11px] text-[var(--ui-text-muted)]">{order.source}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[var(--ui-text)]">{order.customer || "Guest"}</p>
                      <p className="text-xs text-[var(--ui-text-muted)]">{order.email || "—"}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ui-text-muted)]">
                      {order.items.join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--ui-text)]">
                      {inr(order.total)}
                      {order.discount > 0 ? (
                        <span className="block text-[11px] text-emerald-400">
                          -{inr(order.discount)} coupon
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          order.status === "paid"
                            ? "success"
                            : order.status.includes("refund")
                              ? "warning"
                              : order.status === "failed"
                                ? "danger"
                                : "neutral"
                        }
                      >
                        {order.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ui-text-muted)]">
                      {new Date(order.created_at).toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {(order.status === "paid" || order.status === "partially_refunded") &&
                      order.total > 0 ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setRefundOrder(order);
                            setRefundAmount(String(order.total));
                          }}
                        >
                          <RotateCcw size={12} /> Refund
                        </Button>
                      ) : (
                        <span className="text-xs text-[var(--ui-text-subtle)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}

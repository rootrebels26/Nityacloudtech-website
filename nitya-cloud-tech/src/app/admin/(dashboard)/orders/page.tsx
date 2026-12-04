"use client";

import { useState } from "react";

import { inr, useAdminApi } from "@/lib/adminApi";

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

const STATUSES = ["", "paid", "pending", "failed", "refunded"];

export default function AdminOrdersPage() {
  const [status, setStatus] = useState("");
  const path = status ? `orders?status=${status}&limit=100` : "orders?limit=100";
  const { data, error, loading, reload } = useAdminApi<{ items: Order[]; count: number }>(
    path,
    [status],
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Orders</h1>
          <p className="mt-1 text-sm text-slate-400">
            Guest and registered purchases, including WhatsApp delivery status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
          >
            {STATUSES.map((value) => (
              <option key={value || "all"} value={value}>
                {value || "All statuses"}
              </option>
            ))}
          </select>
          <button
            onClick={() => void reload()}
            className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5"
          >
            Refresh
          </button>
        </div>
      </header>

      {loading ? <p className="text-sm text-slate-400">Loading orders…</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      {data ? (
        <>
          <p className="text-xs text-slate-500">{data.count} order(s)</p>
          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="min-w-full text-sm">
              <thead className="bg-white/[0.04] text-left text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.items.map((order) => (
                  <tr key={order.order_ref} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs text-white">{order.order_ref}</p>
                      <p className="text-[11px] text-slate-500">{order.source}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-white">{order.customer || "Guest"}</p>
                      <p className="text-xs text-slate-500">{order.email || "—"}</p>
                      <p className="text-xs text-slate-500">{order.phone || ""}</p>
                    </td>
                    <td className="max-w-[220px] px-4 py-3 text-xs text-slate-300">
                      {order.items.join(", ")}
                    </td>
                    <td className="px-4 py-3 text-white">
                      {inr(order.total)}
                      {order.discount > 0 ? (
                        <span className="block text-[11px] text-emerald-400">
                          −{inr(order.discount)}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          order.status === "paid"
                            ? "text-emerald-400"
                            : order.status === "failed"
                              ? "text-red-400"
                              : "text-amber-400"
                        }
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400">
                      {new Date(order.created_at).toLocaleString("en-IN")}
                      {order.paid_at ? (
                        <span className="block text-emerald-500">paid</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      No orders match this filter.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}

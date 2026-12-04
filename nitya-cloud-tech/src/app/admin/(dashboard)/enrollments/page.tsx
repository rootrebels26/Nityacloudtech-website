"use client";

import { useAdminApi } from "@/lib/adminApi";

type Enrollment = {
  id: number;
  course: string | null;
  status: string;
  enrolled_at: string;
  whatsapp_granted: boolean;
  user_id: number | null;
  guest_customer_id: number | null;
};

export default function AdminEnrollmentsPage() {
  const { data, error, loading } = useAdminApi<{ items: Enrollment[] }>("enrollments");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-white">Enrollments</h1>
        <p className="mt-1 text-sm text-slate-400">
          Created only after a verified payment. WhatsApp access is granted at the same time.
        </p>
      </header>

      {loading ? <p className="text-sm text-slate-400">Loading enrollments…</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      {data ? (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="min-w-full text-sm">
            <thead className="bg-white/[0.04] text-left text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Buyer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">WhatsApp</th>
                <th className="px-4 py-3">Enrolled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 text-white">{row.course || "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {row.user_id ? `user #${row.user_id}` : `guest #${row.guest_customer_id}`}
                  </td>
                  <td className="px-4 py-3">
                    <span className={row.status === "active" ? "text-emerald-400" : "text-slate-400"}>
                      {row.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {row.whatsapp_granted ? (
                      <span className="text-emerald-400">granted</span>
                    ) : (
                      <span className="text-slate-500">not granted</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {new Date(row.enrolled_at).toLocaleString("en-IN")}
                  </td>
                </tr>
              ))}
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No enrollments yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

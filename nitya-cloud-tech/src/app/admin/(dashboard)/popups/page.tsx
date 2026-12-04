"use client";

import { useState } from "react";

import { adminRequest, useAdminApi } from "@/lib/adminApi";

type Popup = {
  id: number;
  title: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  frequency: string;
  is_active: boolean;
};

const field =
  "w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400";
const BLANK = { title: "", button_url: "", starts_at: "", ends_at: "", frequency: "once_per_day" };

export default function AdminPopupsPage() {
  const { data, error, loading, reload } = useAdminApi<{ items: Popup[] }>("popups");
  const [form, setForm] = useState({ ...BLANK });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toIso = (value: string) => (value ? new Date(value).toISOString() : undefined);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const result = await adminRequest("popups", "POST", {
      title: form.title,
      button_url: form.button_url || undefined,
      starts_at: toIso(form.starts_at),
      ends_at: toIso(form.ends_at),
      frequency: form.frequency,
      is_active: true,
    });
    setBusy(false);
    if (!result.ok) return setMessage(result.message || "Could not create the popup.");
    setMessage("Popup created.");
    setForm({ ...BLANK });
    await reload();
  };

  const toggle = async (popup: Popup) => {
    await adminRequest(`popups/${popup.id}`, "PATCH", { is_active: !popup.is_active });
    await reload();
  };

  const remove = async (popup: Popup) => {
    if (!confirm(`Delete "${popup.title}"?`)) return;
    await adminRequest(`popups/${popup.id}`, "DELETE");
    await reload();
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white">Popups &amp; announcements</h1>
        <p className="mt-1 text-sm text-slate-400">
          Expired popups never render — the API filters by the schedule window.
        </p>
      </header>

      <form onSubmit={create} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="mb-4 text-sm font-semibold text-white">New popup</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={field} placeholder="Title" value={form.title} required
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <input className={field} placeholder="Button URL" value={form.button_url}
            onChange={(e) => setForm({ ...form, button_url: e.target.value })} />
          <input className={field} type="datetime-local" value={form.starts_at}
            onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
          <input className={field} type="datetime-local" value={form.ends_at}
            onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
          <select className={field} value={form.frequency}
            onChange={(e) => setForm({ ...form, frequency: e.target.value })}>
            <option value="once_per_session">Once per session</option>
            <option value="once_per_day">Once per day</option>
            <option value="always">Always</option>
          </select>
        </div>
        <div className="mt-4 flex items-center gap-3">
          <button type="submit" disabled={busy}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {busy ? "Saving…" : "Create popup"}
          </button>
          {message ? <span className="text-sm text-cyan-300">{message}</span> : null}
        </div>
      </form>

      {loading ? <p className="text-sm text-slate-400">Loading popups…</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}

      {data ? (
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="min-w-full text-sm">
            <thead className="bg-white/[0.04] text-left text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">Popup</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Frequency</th>
                <th className="px-4 py-3">State</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.items.map((popup) => (
                <tr key={popup.id}>
                  <td className="px-4 py-3 text-white">{popup.title}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {popup.starts_at
                      ? new Date(popup.starts_at).toLocaleDateString("en-IN")
                      : "—"}
                    {" → "}
                    {popup.ends_at ? new Date(popup.ends_at).toLocaleDateString("en-IN") : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs">{popup.frequency}</td>
                  <td className="px-4 py-3">
                    <button onClick={() => toggle(popup)}
                      className={popup.is_active ? "text-emerald-400" : "text-slate-500"}>
                      {popup.is_active ? "active" : "paused"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => remove(popup)}
                      className="text-slate-400 hover:text-red-400">Delete</button>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No popups yet.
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
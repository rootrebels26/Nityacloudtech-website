"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  CheckCircle,
  Clock,
  Phone,
  Search,
  User,
  MessageCircle,
  LogOut,
} from "lucide-react";

type Lead = {
  id: number;
  name: string;
  phone: string;
  interest: string;
  message: string;
  status: string;
  notes: string;
  source: string;
  created_at: string;
  updated_at: string;
};

type Stats = {
  totalLeads: number;
  newLeads: number;
  contactedLeads: number;
  followUpLeads: number;
  convertedLeads: number;
  notInterestedLeads: number;
};

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchLeads = async () => {
    try {
      const res = await fetch("/api/admin/chatbot-leads");

      if (res.status === 401) {
        window.location.href = "/admin/login";
        return;
      }

      const data = await res.json();

      if (data.success) {
        setLeads(data.leads);
        setStats(data.stats);
      }
    } catch (error) {
      console.error("Error fetching leads:", error);
    } finally {
      setLoading(false);
    }
  };

  const updateLead = async (
    id: number,
    status: string,
    notes: string
  ) => {
    try {
      const res = await fetch("/api/admin/chatbot-leads", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id,
          status,
          notes,
        }),
      });

      const data = await res.json();

      if (data.success) {
        fetchLeads();
      } else {
        alert(data.message);
      }
    } catch (error) {
      console.error("Error updating lead:", error);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", {
        method: "POST",
      });

      window.location.href = "/admin/login";
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, []);

  const filteredLeads = leads.filter((lead) =>
    `${lead.name} ${lead.phone} ${lead.interest} ${lead.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-7xl">

        {/* Header */}
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="mb-2 text-sm font-semibold text-cyan-300">
              Nitya CloudTech CRM
            </p>

            <h1 className="text-3xl font-bold md:text-5xl">
              Chatbot Leads Dashboard
            </h1>

            <p className="mt-3 max-w-2xl text-slate-400">
              Track leads, manage follow-ups, update status and convert
              enquiries faster.
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/10 px-5 py-3 text-sm font-semibold hover:bg-white/20"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>

        {/* Stats */}
        <div className="mb-8 grid gap-4 md:grid-cols-3 lg:grid-cols-6">
          <StatCard
            title="Total"
            value={stats?.totalLeads || 0}
            icon={<BarChart3 size={20} />}
          />

          <StatCard
            title="New"
            value={stats?.newLeads || 0}
            icon={<Clock size={20} />}
          />

          <StatCard
            title="Contacted"
            value={stats?.contactedLeads || 0}
            icon={<Phone size={20} />}
          />

          <StatCard
            title="Follow Up"
            value={stats?.followUpLeads || 0}
            icon={<Clock size={20} />}
          />

          <StatCard
            title="Converted"
            value={stats?.convertedLeads || 0}
            icon={<CheckCircle size={20} />}
          />

          <StatCard
            title="Not Interested"
            value={stats?.notInterestedLeads || 0}
            icon={<User size={20} />}
          />
        </div>

        {/* Search */}
        <div className="mb-8 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
          <Search size={18} className="text-slate-400" />

          <input
            type="text"
            placeholder="Search by name, phone, interest..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm outline-none placeholder:text-slate-500"
          />
        </div>

        {/* Table */}
        {loading ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center text-slate-400">
            Loading leads...
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center text-slate-400">
            No leads found.
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-white/10 text-slate-300">
                  <tr>
                    <th className="px-5 py-4">Lead</th>
                    <th className="px-5 py-4">Interest</th>
                    <th className="px-5 py-4">Message</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Notes</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredLeads.map((lead) => (
                    <LeadRow
                      key={lead.id}
                      lead={lead}
                      updateLead={updateLead}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.05] p-5">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-400/10 text-cyan-300">
        {icon}
      </div>

      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-slate-400">{title}</p>
    </div>
  );
}

function LeadRow({
  lead,
  updateLead,
}: {
  lead: Lead;
  updateLead: (
    id: number,
    status: string,
    notes: string
  ) => void;
}) {
  const [status, setStatus] = useState(lead.status || "New");
  const [notes, setNotes] = useState(lead.notes || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    try {
      setSaving(true);
      await updateLead(lead.id, status, notes);
    } finally {
      setSaving(false);
    }
  };

  const whatsappText = encodeURIComponent(
    `Hi ${lead.name}, thank you for showing interest in ${lead.interest}. This is Nitya CloudTech team. How can we help you further?`
  );

  const whatsappLink = `https://wa.me/91${lead.phone}?text=${whatsappText}`;

  return (
    <tr className="border-t border-white/10 align-top">
      <td className="px-5 py-5">
        <p className="font-semibold text-white">{lead.name}</p>
        <p className="mt-1 text-slate-400">{lead.phone}</p>
      </td>

      <td className="px-5 py-5 text-slate-300">
        {lead.interest}
      </td>

      <td className="px-5 py-5 text-slate-400 max-w-[220px]">
        {lead.message || "No message"}
      </td>

      <td className="px-5 py-5">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none"
        >
          <option>New</option>
          <option>Contacted</option>
          <option>Follow Up</option>
          <option>Converted</option>
          <option>Not Interested</option>
        </select>
      </td>

      <td className="px-5 py-5">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add notes..."
          className="min-h-[100px] w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-white outline-none placeholder:text-slate-500"
        />
      </td>

      <td className="px-5 py-5 text-slate-400">
        {new Date(lead.created_at).toLocaleDateString("en-IN")}
      </td>

      <td className="space-y-3 px-5 py-5">
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full rounded-xl bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Save"}
        </button>

        <a
          href={whatsappLink}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          <MessageCircle size={16} />
          WhatsApp
        </a>
      </td>
    </tr>
  );
}
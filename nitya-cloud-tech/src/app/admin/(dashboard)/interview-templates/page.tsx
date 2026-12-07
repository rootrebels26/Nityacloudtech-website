"use client";

import { useCallback, useEffect, useState } from "react";
import { Gift, Plus, Sparkles, Trash2 } from "lucide-react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Input,
  SkeletonTable,
  Textarea,
  useToast,
} from "@/Components/ui";
import { adminRequest } from "@/lib/adminApi";

type TemplateRow = {
  id: number;
  slug: string;
  title: string;
  role_title: string;
  category: string;
  difficulty: string;
  description: string | null;
  prompts: string[];
  is_default: boolean;
  is_active: boolean;
};

type StudentRow = { id: number; email: string; full_name: string };
type GrantRow = {
  id: number;
  user_id: number;
  user_email: string | null;
  template_id: number;
  template_title: string | null;
  source: string;
  reason: string;
  is_active: boolean;
  expires_at: string | null;
};

export default function AdminInterviewTemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [tplForm, setTplForm] = useState({
    slug: "",
    title: "",
    role_title: "",
    category: "technical",
    difficulty: "medium",
    description: "",
    prompts: "",
    is_default: false,
  });

  const [grantForm, setGrantForm] = useState({
    user_id: "",
    template_ids: [] as number[],
    reason: "",
    expires_days: "",
  });

  const loadAll = useCallback(async () => {
    const [tRes, uRes, gRes] = await Promise.all([
      fetch("/api/admin/proxy/erp/interview-templates", { cache: "no-store" }),
      fetch("/api/admin/proxy/users?role=USER&limit=100", { cache: "no-store" }),
      fetch("/api/admin/proxy/erp/interview-templates/grants", { cache: "no-store" }),
    ]);
    if (tRes.ok) setTemplates(((await tRes.json()) as { items?: TemplateRow[] }).items ?? []);
    if (uRes.ok) setStudents(((await uRes.json()) as { items?: StudentRow[] }).items ?? []);
    if (gRes.ok) setGrants(((await gRes.json()) as { items?: GrantRow[] }).items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/admin/proxy/erp/interview-templates", { cache: "no-store" }),
      fetch("/api/admin/proxy/users?role=USER&limit=100", { cache: "no-store" }),
      fetch("/api/admin/proxy/erp/interview-templates/grants", { cache: "no-store" }),
    ]).then(async ([tRes, uRes, gRes]) => {
      if (!active) return;
      setLoading(false);
      if (tRes.ok) setTemplates(((await tRes.json()) as { items?: TemplateRow[] }).items ?? []);
      if (uRes.ok) setStudents(((await uRes.json()) as { items?: StudentRow[] }).items ?? []);
      if (gRes.ok) setGrants(((await gRes.json()) as { items?: GrantRow[] }).items ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const createTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await adminRequest("erp/interview-templates", "POST", {
      slug: tplForm.slug.trim().toLowerCase(),
      title: tplForm.title.trim(),
      role_title: tplForm.role_title.trim(),
      category: tplForm.category,
      difficulty: tplForm.difficulty,
      description: tplForm.description.trim() || null,
      prompts: tplForm.prompts
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      is_default: tplForm.is_default,
      is_active: true,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not create template", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Interview template created" });
    setTplForm({
      slug: "",
      title: "",
      role_title: "",
      category: "technical",
      difficulty: "medium",
      description: "",
      prompts: "",
      is_default: false,
    });
    await loadAll();
  };

  const grantPack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantForm.user_id || grantForm.template_ids.length === 0) return;
    const expires_at =
      grantForm.expires_days && Number(grantForm.expires_days) > 0
        ? new Date(Number(grantForm.expires_days) * 86400_000 + Date.parse("2026-12-07T00:00:00Z")).toISOString()
        : null;
    const res = await adminRequest("erp/interview-templates/grant", "POST", {
      user_id: Number(grantForm.user_id),
      template_ids: grantForm.template_ids,
      reason: grantForm.reason.trim(),
      source: grantForm.template_ids.length > 1 ? "pack" : "admin_grant",
      expires_at,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Grant failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Interview template entitlement granted" });
    setGrantForm({ user_id: "", template_ids: [], reason: "", expires_days: "" });
    await loadAll();
  };

  const revokeGrant = async (id: number) => {
    const res = await adminRequest(`erp/interview-templates/grants/${id}/revoke`, "POST", {
      reason: "Revoked from Interview Templates Admin",
    });
    if (res.ok) {
      toast({ tone: "success", title: "Template access revoked" });
      await loadAll();
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Interview Templates &amp; Student Entitlements
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Manage curated mock-interview templates and grant individual or multi-template packs to
          students. All template permissions are enforced on the server.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Create interview template" />
          <form onSubmit={createTemplate} className="space-y-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                required
                placeholder="Slug (e.g. aws-sre-senior)"
                value={tplForm.slug}
                onChange={(e) => setTplForm((f) => ({ ...f, slug: e.target.value }))}
              />
              <Input
                required
                placeholder="Title (e.g. AWS Cloud Architect Pack)"
                value={tplForm.title}
                onChange={(e) => setTplForm((f) => ({ ...f, title: e.target.value }))}
              />
              <Input
                required
                placeholder="Target role (e.g. Cloud Architect)"
                value={tplForm.role_title}
                onChange={(e) => setTplForm((f) => ({ ...f, role_title: e.target.value }))}
              />
              <select
                value={tplForm.difficulty}
                onChange={(e) => setTplForm((f) => ({ ...f, difficulty: e.target.value }))}
                className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <Textarea
              rows={2}
              placeholder="Seed questions (one per line, optional)"
              value={tplForm.prompts}
              onChange={(e) => setTplForm((f) => ({ ...f, prompts: e.target.value }))}
            />
            <label className="flex items-center gap-2 text-xs text-[var(--ui-text)]">
              <input
                type="checkbox"
                checked={tplForm.is_default}
                onChange={(e) => setTplForm((f) => ({ ...f, is_default: e.target.checked }))}
              />
              Default template (available to all eligible interview users)
            </label>
            <Button type="submit" size="sm">
              <Plus size={14} /> Create Template
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader title="Grant templates / pack to student" />
          <form onSubmit={grantPack} className="space-y-3">
            <select
              required
              value={grantForm.user_id}
              onChange={(e) => setGrantForm((f) => ({ ...f, user_id: e.target.value }))}
              className="w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
            >
              <option value="">Select student…</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.full_name} ({s.email})
                </option>
              ))}
            </select>

            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[var(--ui-border)] p-2 text-xs">
              {templates.map((t) => {
                const picked = grantForm.template_ids.includes(t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() =>
                      setGrantForm((f) => ({
                        ...f,
                        template_ids: picked
                          ? f.template_ids.filter((x) => x !== t.id)
                          : [...f.template_ids, t.id],
                      }))
                    }
                    className={`rounded-md border px-2 py-1 ${
                      picked
                        ? "border-[var(--ui-accent)] bg-[var(--ui-accent)]/15 text-[var(--ui-text)]"
                        : "border-[var(--ui-border)] text-[var(--ui-text-muted)]"
                    }`}
                  >
                    {t.title}
                  </button>
                );
              })}
            </div>

            <Input
              required
              minLength={3}
              placeholder="Audit reason (e.g. 5-template placement bundle)"
              value={grantForm.reason}
              onChange={(e) => setGrantForm((f) => ({ ...f, reason: e.target.value }))}
            />
            <Button type="submit" size="sm" disabled={grantForm.template_ids.length === 0}>
              <Gift size={14} /> Grant Selected ({grantForm.template_ids.length})
            </Button>
          </form>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={`Templates (${templates.length})`} />
          {loading ? (
            <SkeletonTable rows={3} />
          ) : templates.length === 0 ? (
            <EmptyState icon={<Sparkles size={20} />} title="No templates configured yet" />
          ) : (
            <div className="divide-y divide-[var(--ui-border)] text-xs">
              {templates.map((t) => (
                <div key={t.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-[var(--ui-text)]">{t.title}</p>
                    <p className="text-[var(--ui-text-muted)]">
                      {t.role_title} · {t.difficulty} · slug: {t.slug}
                    </p>
                  </div>
                  <Badge tone={t.is_default ? "info" : "neutral"}>
                    {t.is_default ? "Default" : "Gated / Grant"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Active & historical template grants" />
          {grants.length === 0 ? (
            <EmptyState title="No template grants issued yet" />
          ) : (
            <div className="divide-y divide-[var(--ui-border)] text-xs">
              {grants.map((g) => (
                <div key={g.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium text-[var(--ui-text)]">
                      {g.user_email} → {g.template_title}
                    </p>
                    <p className="text-[var(--ui-text-muted)]">{g.reason}</p>
                  </div>
                  {g.is_active ? (
                    <Button size="sm" variant="secondary" onClick={() => void revokeGrant(g.id)}>
                      <Trash2 size={12} /> Revoke
                    </Button>
                  ) : (
                    <Badge tone="neutral">Revoked/Expired</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

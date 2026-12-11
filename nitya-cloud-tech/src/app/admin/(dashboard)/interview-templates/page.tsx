"use client";

import { useCallback, useEffect, useState } from "react";
import { Gift, Globe, Plus, RefreshCw, Sparkles, Trash2 } from "lucide-react";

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

type QuestionBankItem = {
  id: number;
  role_slug: string;
  role_title: string;
  category: string;
  difficulty: string;
  question: string;
  focus: string | null;
  source_url: string | null;
  source_confidence: number;
  retrieved_at: string;
};

type ScraperPreset = {
  role_slug: string;
  role_title: string;
  stackexchange_site: string;
  tags: string[];
};

export default function AdminInterviewTemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [bankTotal, setBankTotal] = useState(0);
  const [presets, setPresets] = useState<ScraperPreset[]>([]);
  const [bankItems, setBankItems] = useState<QuestionBankItem[]>([]);
  const [bankSearch, setBankSearch] = useState("");
  const [scraping, setScraping] = useState(false);
  const [scrapeForm, setScrapeForm] = useState({
    role: "Data Engineer",
    difficulty: "medium",
    custom_url: "",
    use_stackexchange: true,
    include_official_docs: true,
  });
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
    const [tRes, uRes, gRes, qRes] = await Promise.all([
      fetch("/api/admin/proxy/erp/interview-templates", { cache: "no-store" }),
      fetch("/api/admin/proxy/users?role=USER&limit=100", { cache: "no-store" }),
      fetch("/api/admin/proxy/erp/interview-templates/grants", { cache: "no-store" }),
      fetch("/api/admin/proxy/erp/question-bank?limit=40", { cache: "no-store" }),
    ]);
    if (tRes.ok) setTemplates(((await tRes.json()) as { items?: TemplateRow[] }).items ?? []);
    if (uRes.ok) setStudents(((await uRes.json()) as { items?: StudentRow[] }).items ?? []);
    if (gRes.ok) setGrants(((await gRes.json()) as { items?: GrantRow[] }).items ?? []);
    if (qRes.ok) {
      const qb = (await qRes.json()) as {
        total?: number;
        presets?: ScraperPreset[];
        items?: QuestionBankItem[];
      };
      setBankTotal(qb.total ?? 0);
      setPresets(qb.presets ?? []);
      setBankItems(qb.items ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/admin/proxy/erp/interview-templates", { cache: "no-store" }),
      fetch("/api/admin/proxy/users?role=USER&limit=100", { cache: "no-store" }),
      fetch("/api/admin/proxy/erp/interview-templates/grants", { cache: "no-store" }),
      fetch("/api/admin/proxy/erp/question-bank?limit=40", { cache: "no-store" }),
    ]).then(async ([tRes, uRes, gRes, qRes]) => {
      if (!active) return;
      setLoading(false);
      if (tRes.ok) setTemplates(((await tRes.json()) as { items?: TemplateRow[] }).items ?? []);
      if (uRes.ok) setStudents(((await uRes.json()) as { items?: StudentRow[] }).items ?? []);
      if (gRes.ok) setGrants(((await gRes.json()) as { items?: GrantRow[] }).items ?? []);
      if (qRes.ok) {
        const qb = (await qRes.json()) as {
          total?: number;
          presets?: ScraperPreset[];
          items?: QuestionBankItem[];
        };
        setBankTotal(qb.total ?? 0);
        setPresets(qb.presets ?? []);
        setBankItems(qb.items ?? []);
      }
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

  const runLiveScrape = async (e: React.FormEvent) => {
    e.preventDefault();
    setScraping(true);
    const res = await adminRequest("erp/question-bank/scrape", "POST", {
      role: scrapeForm.role.trim(),
      difficulty: scrapeForm.difficulty,
      custom_url: scrapeForm.custom_url.trim() || null,
      use_stackexchange: scrapeForm.use_stackexchange,
      include_official_docs: scrapeForm.include_official_docs,
      limit: 8,
    });
    setScraping(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Live scrape failed", description: res.message });
      return;
    }
    const payload = res.data as {
      inserted?: number;
      fetched?: number;
      skipped_duplicates?: number;
      robots_blocked?: number;
    };
    toast({
      tone: "success",
      title: `Added ${payload.inserted ?? 0} free question(s)`,
      description: `Fetched ${payload.fetched ?? 0} · ${payload.skipped_duplicates ?? 0} duplicates skipped · ₹0 API cost`,
    });
    await loadAll();
  };

  const deactivateQuestion = async (id: number) => {
    const res = await adminRequest(`erp/question-bank/${id}`, "DELETE");
    if (res.ok) {
      toast({ tone: "success", title: "Question archived from bank" });
      await loadAll();
    }
  };

  const filteredBank = bankSearch.trim()
    ? bankItems.filter((item) =>
        `${item.role_title} ${item.question} ${item.focus ?? ""}`
          .toLowerCase()
          .includes(bankSearch.trim().toLowerCase()),
      )
    : bankItems;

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

      <Card>
        <CardHeader
          title={`Live Question Bank & Free Scraper (${bankTotal} cached)`}
          description="Fetch free engineering questions from StackExchange Public API and robots.txt-checked official docs with 0 external keys and 0 AI tokens."
          actions={<Badge tone="success">Free · ₹0 AI Cost</Badge>}
        />

        <form onSubmit={runLiveScrape} className="mb-5 grid gap-3 md:grid-cols-4">
          <select
            value={scrapeForm.role}
            onChange={(e) => setScrapeForm((f) => ({ ...f, role: e.target.value }))}
            className="h-10 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
          >
            {(presets.length > 0
              ? presets.map((p) => p.role_title)
              : ["Data Engineer", "Python Backend Engineer", "Cloud / DevOps Engineer"]
            ).map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>

          <select
            value={scrapeForm.difficulty}
            onChange={(e) => setScrapeForm((f) => ({ ...f, difficulty: e.target.value }))}
            className="h-10 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-sm text-[var(--ui-text)]"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <Input
            placeholder="Custom public HTTPS docs URL (optional)"
            value={scrapeForm.custom_url}
            onChange={(e) => setScrapeForm((f) => ({ ...f, custom_url: e.target.value }))}
            className="md:col-span-2"
          />

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--ui-text-muted)] md:col-span-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={scrapeForm.use_stackexchange}
                onChange={(e) =>
                  setScrapeForm((f) => ({ ...f, use_stackexchange: e.target.checked }))
                }
              />
              StackExchange Free API
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={scrapeForm.include_official_docs}
                onChange={(e) =>
                  setScrapeForm((f) => ({ ...f, include_official_docs: e.target.checked }))
                }
              />
              Official Docs (robots.txt checked)
            </label>
          </div>

          <Button type="submit" size="sm" loading={scraping}>
            <RefreshCw size={14} /> Run free live scrape
          </Button>
        </form>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Input
            placeholder="Filter cached questions by role, keyword, or topic…"
            value={bankSearch}
            onChange={(e) => setBankSearch(e.target.value)}
            className="max-w-sm"
          />
          <span className="text-xs text-[var(--ui-text-subtle)]">
            Showing {filteredBank.length} of {bankTotal} active cached question(s)
          </span>
        </div>

        <div className="max-h-72 divide-y divide-[var(--ui-border)] overflow-y-auto text-xs">
          {filteredBank.map((q) => (
            <div key={q.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <p className="font-medium text-[var(--ui-text)]">{q.question}</p>
                <p className="mt-0.5 text-[var(--ui-text-muted)]">
                  {q.role_title} · {q.difficulty}
                  {q.focus ? ` · ${q.focus}` : ""}
                  {q.source_url ? (
                    <>
                      {" · "}
                      <a
                        href={q.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[var(--ui-brand)] hover:underline"
                      >
                        <Globe size={11} /> source
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void deactivateQuestion(q.id)}
                title="Archive from question bank"
              >
                <Trash2 size={12} />
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

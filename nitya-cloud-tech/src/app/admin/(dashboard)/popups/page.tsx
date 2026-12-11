"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Megaphone, Plus, RotateCcw, Save, Trash2 } from "lucide-react";

import AnnouncementBanner, {
  DEFAULT_HOMEPAGE_BANNER,
  type HomepageBannerConfig,
} from "@/Components/AnnouncementBanner";
import { Badge, Button, Card, CardHeader, Input, Textarea, useToast } from "@/Components/ui";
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

type AnnouncementItem = {
  id: number;
  title: string;
  message: string | null;
  kind: string;
  target_audience: string;
  course_id: number | null;
  batch_id: number | null;
  priority: number;
  cta_text: string | null;
  cta_url: string | null;
  is_published: boolean;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
};

const BLANK_POPUP = { title: "", button_url: "", starts_at: "", ends_at: "", frequency: "once_per_day" };

export default function AdminPopupsAndAnnouncementsPage() {
  const { toast } = useToast();
  const popups = useAdminApi<{ items: Popup[] }>("popups");
  const bannerApi = useAdminApi<HomepageBannerConfig>("homepage-banner");
  const [bannerDraft, setBannerDraft] = useState<HomepageBannerConfig | null>(null);
  const bannerForm: HomepageBannerConfig = bannerDraft ?? bannerApi.data ?? DEFAULT_HOMEPAGE_BANNER;
  const setBannerField = <K extends keyof HomepageBannerConfig>(
    key: K,
    value: HomepageBannerConfig[K],
  ) => setBannerDraft((prev) => ({ ...(prev ?? bannerApi.data ?? DEFAULT_HOMEPAGE_BANNER), [key]: value }));
  const [bannerBusy, setBannerBusy] = useState(false);

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [courses, setCourses] = useState<{ id: number; title: string }[]>([]);
  const [batches, setBatches] = useState<{ id: number; name: string }[]>([]);
  const [popupForm, setPopupForm] = useState({ ...BLANK_POPUP });
  const [annForm, setAnnForm] = useState({
    title: "",
    message: "",
    kind: "info",
    target_audience: "everyone",
    course_id: "",
    batch_id: "",
    priority: 1,
    cta_text: "",
    cta_url: "",
    starts_at: "",
    ends_at: "",
    is_published: true,
  });
  const [showPreview, setShowPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadAnnouncements = useCallback(async () => {
    const [aRes, cRes, bRes] = await Promise.all([
      fetch("/api/admin/proxy/announcements", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
      fetch("/api/user/proxy/lms/batches", { cache: "no-store" }),
    ]);
    if (aRes.ok) setAnnouncements(((await aRes.json()) as { items?: AnnouncementItem[] }).items ?? []);
    if (cRes.ok) setCourses(((await cRes.json()) as { items?: { id: number; title: string }[] }).items ?? []);
    if (bRes.ok) setBatches(((await bRes.json()) as { items?: { id: number; name: string }[] }).items ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch("/api/admin/proxy/announcements", { cache: "no-store" }),
      fetch("/api/admin/proxy/courses", { cache: "no-store" }),
      fetch("/api/user/proxy/lms/batches", { cache: "no-store" }),
    ]).then(async ([aRes, cRes, bRes]) => {
      if (!active) return;
      if (aRes.ok) setAnnouncements(((await aRes.json()) as { items?: AnnouncementItem[] }).items ?? []);
      if (cRes.ok) setCourses(((await cRes.json()) as { items?: { id: number; title: string }[] }).items ?? []);
      if (bRes.ok) setBatches(((await bRes.json()) as { items?: { id: number; name: string }[] }).items ?? []);
    });
    return () => {
      active = false;
    };
  }, []);

  const toIso = (value: string) => (value ? new Date(value).toISOString() : null);

  const saveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerBusy(true);
    const res = await adminRequest("homepage-banner", "PUT", bannerForm);
    setBannerBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save homepage banner", description: res.message });
      return;
    }
    setBannerDraft(null);
    toast({ tone: "success", title: "Homepage announcement banner updated live" });
    await bannerApi.reload();
  };

  const resetBannerDefault = async () => {
    setBannerBusy(true);
    const res = await adminRequest("homepage-banner", "PUT", DEFAULT_HOMEPAGE_BANNER);
    setBannerBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Reset failed", description: res.message });
      return;
    }
    setBannerDraft(null);
    toast({ tone: "success", title: "Homepage banner reset to default" });
    await bannerApi.reload();
  };

  const createAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await adminRequest("announcements", "POST", {
      title: annForm.title.trim(),
      message: annForm.message.trim() || null,
      kind: annForm.kind,
      target_audience: annForm.target_audience,
      course_id: annForm.target_audience === "course" && annForm.course_id ? Number(annForm.course_id) : null,
      batch_id: annForm.target_audience === "batch" && annForm.batch_id ? Number(annForm.batch_id) : null,
      priority: Number(annForm.priority) || 0,
      cta_text: annForm.cta_text.trim() || null,
      cta_url: annForm.cta_url.trim() || null,
      starts_at: toIso(annForm.starts_at),
      ends_at: toIso(annForm.ends_at),
      is_published: annForm.is_published,
      is_active: true,
    });
    setBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save announcement", description: res.message });
      return;
    }
    toast({ tone: "success", title: annForm.is_published ? "Announcement published" : "Draft saved" });
    setAnnForm({
      title: "",
      message: "",
      kind: "info",
      target_audience: "everyone",
      course_id: "",
      batch_id: "",
      priority: 1,
      cta_text: "",
      cta_url: "",
      starts_at: "",
      ends_at: "",
      is_published: true,
    });
    await loadAnnouncements();
  };

  const togglePublished = async (a: AnnouncementItem) => {
    await adminRequest(`announcements/${a.id}`, "PATCH", { is_published: !a.is_published });
    await loadAnnouncements();
  };

  const deleteAnnouncement = async (id: number) => {
    await adminRequest(`announcements/${id}`, "DELETE");
    await loadAnnouncements();
  };

  const createPopup = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const result = await adminRequest("popups", "POST", {
      title: popupForm.title,
      button_url: popupForm.button_url || undefined,
      starts_at: toIso(popupForm.starts_at) || undefined,
      ends_at: toIso(popupForm.ends_at) || undefined,
      frequency: popupForm.frequency,
      is_active: true,
    });
    setBusy(false);
    if (!result.ok) {
      toast({ tone: "error", title: "Could not save popup", description: result.message });
      return;
    }
    toast({ tone: "success", title: "Popup saved" });
    setPopupForm({ ...BLANK_POPUP });
    await popups.reload();
  };

  const togglePopup = async (popup: Popup) => {
    await adminRequest(`popups/${popup.id}`, "PATCH", { is_active: !popup.is_active });
    await popups.reload();
  };

  const removePopup = async (popup: Popup) => {
    await adminRequest(`popups/${popup.id}`, "DELETE");
    await popups.reload();
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
          Platform Announcements, Targeted Notifications &amp; Homepage Popups
        </h1>
        <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
          Publish scheduled notices targeted by role, course, or batch. Draft and expired items never
          leak to student portals.
        </p>
      </header>

      {/* Live Homepage Top Announcement Banner */}
      <Card className="space-y-4">
        <CardHeader
          title="Homepage Top Announcement Banner (Live Site Bar)"
          description="Directly controls the black &amp; neon-lime banner bar rendered at the top of the public homepage."
          actions={
            <Badge tone={bannerForm.enabled ? "success" : "neutral"}>
              {bannerForm.enabled ? "Visible on /" : "Hidden on /"}
            </Badge>
          }
        />

        <div className="overflow-hidden rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)]">
          <div className="bg-[var(--ui-surface-muted)] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--ui-text-subtle)]">
            Live Preview ({bannerForm.enabled ? "Shown at top of homepage" : "Currently hidden"})
          </div>
          {bannerForm.enabled ? (
            <AnnouncementBanner banner={bannerForm} />
          ) : (
            <p className="px-4 py-3 text-xs text-[var(--ui-text-subtle)]">
              Banner is disabled and hidden on the public homepage.
            </p>
          )}
        </div>

        <form onSubmit={saveBanner} className="space-y-3">
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--ui-text)]">
            <input
              type="checkbox"
              checked={bannerForm.enabled}
              onChange={(e) => setBannerField("enabled", e.target.checked)}
            />
            Show announcement banner at the top of the public homepage
          </label>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                Lime Badge Text
              </label>
              <Input
                value={bannerForm.badge_text}
                onChange={(e) => setBannerField("badge_text", e.target.value)}
                placeholder="ENROLMENT OPEN"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                Banner Announcement Text
              </label>
              <Input
                required
                value={bannerForm.message}
                onChange={(e) => setBannerField("message", e.target.value)}
                placeholder="Upcoming live batches for Microsoft Fabric, Databricks & Cloud Data Engineering."
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                Secondary Button Text
              </label>
              <Input
                value={bannerForm.secondary_cta_text ?? ""}
                onChange={(e) => setBannerField("secondary_cta_text", e.target.value || null)}
                placeholder="Browse programs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                Secondary Button URL
              </label>
              <Input
                value={bannerForm.secondary_cta_url ?? ""}
                onChange={(e) => setBannerField("secondary_cta_url", e.target.value || null)}
                placeholder="/programs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                Primary Lime Button Text
              </label>
              <Input
                value={bannerForm.primary_cta_text ?? ""}
                onChange={(e) => setBannerField("primary_cta_text", e.target.value || null)}
                placeholder="Book Consultation →"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-[var(--ui-text-muted)]">
                Primary Lime Button URL
              </label>
              <Input
                value={bannerForm.primary_cta_url ?? ""}
                onChange={(e) => setBannerField("primary_cta_url", e.target.value || null)}
                placeholder="/contact?type=consulting"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" size="sm" loading={bannerBusy}>
              <Save size={14} /> Save Homepage Banner
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={bannerBusy}
              onClick={() => void resetBannerDefault()}
            >
              <RotateCcw size={13} /> Reset to Default
            </Button>
          </div>
        </form>
      </Card>

      {/* Targeted Announcements Builder */}
      <Card className="space-y-4">
        <CardHeader
          title="Targeted announcement & notification editor"
          actions={
            <Button type="button" size="sm" variant="secondary" onClick={() => setShowPreview((v) => !v)}>
              <Eye size={13} /> {showPreview ? "Hide preview" : "Preview"}
            </Button>
          }
        />

        {showPreview && annForm.title ? (
          <div className="rounded-xl border border-[var(--ui-accent)]/40 bg-[var(--ui-accent)]/10 px-4 py-3 text-sm">
            <div className="flex items-center gap-2">
              <Megaphone size={14} className="text-[var(--ui-accent)]" />
              <span className="font-semibold text-[var(--ui-text)]">{annForm.title}</span>
              <Badge tone="info">{annForm.kind}</Badge>
              <Badge tone="neutral">Audience: {annForm.target_audience}</Badge>
            </div>
            {annForm.message ? (
              <p className="mt-1 text-xs text-[var(--ui-text-muted)]">{annForm.message}</p>
            ) : null}
          </div>
        ) : null}

        <form onSubmit={createAnnouncement} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              required
              placeholder="Title (e.g. Weekend DevOps Batch Open)"
              value={annForm.title}
              onChange={(e) => setAnnForm((f) => ({ ...f, title: e.target.value }))}
            />
            <select
              value={annForm.kind}
              onChange={(e) => setAnnForm((f) => ({ ...f, kind: e.target.value }))}
              className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
            >
              <option value="info">Info</option>
              <option value="launch">Launch</option>
              <option value="sale">Festival Sale / Promo</option>
              <option value="maintenance">Maintenance</option>
            </select>
            <select
              value={annForm.target_audience}
              onChange={(e) => setAnnForm((f) => ({ ...f, target_audience: e.target.value }))}
              className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
            >
              <option value="everyone">Everyone</option>
              <option value="students">All Students</option>
              <option value="instructors">Instructors only</option>
              <option value="course">Specific Course</option>
              <option value="batch">Specific Batch</option>
            </select>
            {annForm.target_audience === "course" ? (
              <select
                value={annForm.course_id}
                onChange={(e) => setAnnForm((f) => ({ ...f, course_id: e.target.value }))}
                className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
              >
                <option value="">Select target course…</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
            ) : null}
            {annForm.target_audience === "batch" ? (
              <select
                value={annForm.batch_id}
                onChange={(e) => setAnnForm((f) => ({ ...f, batch_id: e.target.value }))}
                className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
              >
                <option value="">Select target batch…</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            ) : null}
            <Input
              placeholder="CTA label (optional, e.g. Claim Offer)"
              value={annForm.cta_text}
              onChange={(e) => setAnnForm((f) => ({ ...f, cta_text: e.target.value }))}
            />
            <Input
              placeholder="CTA destination URL (e.g. /pricing)"
              value={annForm.cta_url}
              onChange={(e) => setAnnForm((f) => ({ ...f, cta_url: e.target.value }))}
            />
            <Input
              type="datetime-local"
              value={annForm.ends_at}
              onChange={(e) => setAnnForm((f) => ({ ...f, ends_at: e.target.value }))}
            />
          </div>
          <Textarea
            rows={2}
            placeholder="Announcement message…"
            value={annForm.message}
            onChange={(e) => setAnnForm((f) => ({ ...f, message: e.target.value }))}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs text-[var(--ui-text)]">
              <input
                type="checkbox"
                checked={annForm.is_published}
                onChange={(e) => setAnnForm((f) => ({ ...f, is_published: e.target.checked }))}
              />
              Publish immediately (uncheck to save unpublished draft)
            </label>
            <Button type="submit" size="sm" loading={busy}>
              <Plus size={14} /> {annForm.is_published ? "Publish Announcement" : "Save Draft"}
            </Button>
          </div>
        </form>

        <div className="divide-y divide-[var(--ui-border)] border-t border-[var(--ui-border)] pt-3 text-xs">
          {announcements.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[var(--ui-text)]">{a.title}</span>
                  <Badge tone={a.is_published ? "success" : "warning"}>
                    {a.is_published ? "Published" : "Draft"}
                  </Badge>
                  <Badge tone="neutral">{a.target_audience}</Badge>
                </div>
                {a.message ? <p className="text-[var(--ui-text-muted)]">{a.message}</p> : null}
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" onClick={() => void togglePublished(a)}>
                  {a.is_published ? "Unpublish" : "Publish"}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void deleteAnnouncement(a.id)}>
                  <Trash2 size={12} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Homepage Modal Popups */}
      <Card className="space-y-4">
        <CardHeader title="Homepage marketing popups" />
        <form onSubmit={createPopup} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            required
            placeholder="Popup title"
            value={popupForm.title}
            onChange={(e) => setPopupForm({ ...popupForm, title: e.target.value })}
          />
          <Input
            placeholder="Button URL"
            value={popupForm.button_url}
            onChange={(e) => setPopupForm({ ...popupForm, button_url: e.target.value })}
          />
          <select
            value={popupForm.frequency}
            onChange={(e) => setPopupForm({ ...popupForm, frequency: e.target.value })}
            className="rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2 text-sm text-[var(--ui-text)]"
          >
            <option value="once_per_session">Once per session</option>
            <option value="once_per_day">Once per day</option>
            <option value="always">Always</option>
          </select>
          <Button type="submit" size="sm" loading={busy}>
            Create Popup
          </Button>
        </form>

        {popups.data ? (
          <div className="divide-y divide-[var(--ui-border)] text-xs">
            {popups.data.items.map((popup) => (
              <div key={popup.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="font-semibold text-[var(--ui-text)]">{popup.title}</span>
                  <span className="ml-2 text-[var(--ui-text-muted)]">({popup.frequency})</span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => void togglePopup(popup)}>
                    {popup.is_active ? "Pause" : "Activate"}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => void removePopup(popup)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </Card>
    </div>
  );
}

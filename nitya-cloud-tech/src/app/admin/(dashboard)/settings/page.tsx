"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  Textarea,
  useToast,
} from "@/Components/ui";
import { adminRequest, useAdminApi } from "@/lib/adminApi";

type Setting = {
  key: string;
  value: unknown;
  group: string;
  is_secret: boolean;
  updated_at: string;
};

type ProductRow = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  is_enabled: boolean;
  is_paid: boolean;
};

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const { data, error, loading, reload } = useAdminApi<{ items: Setting[] }>("settings");
  const products = useAdminApi<{ items: ProductRow[] }>("products");
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const profile = useAdminApi<{
    full_name: string;
    email: string;
    phone: string;
    role: string;
  }>("me/profile");

  const [profileForm, setProfileForm] = useState({ full_name: "", email: "", phone: "" });
  const [profileBusy, setProfileBusy] = useState(false);

  useEffect(() => {
    if (!profile.data) return;
    const rafId = requestAnimationFrame(() => {
      setProfileForm({
        full_name: profile.data?.full_name || "",
        email: profile.data?.email || "",
        phone: profile.data?.phone || "",
      });
    });
    return () => cancelAnimationFrame(rafId);
  }, [profile.data]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileBusy(true);
    const res = await adminRequest("me/profile", "PATCH", profileForm);
    setProfileBusy(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update profile", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Admin profile updated" });
    await profile.reload();
  };

  const text = (setting: Setting) =>
    draft[setting.key] ?? JSON.stringify(setting.value, null, 2);

  const toggleProduct = async (product: ProductRow) => {
    const res = await adminRequest(`products/${product.code}`, "PATCH", {
      is_enabled: !product.is_enabled,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not update product", description: res.message });
      return;
    }
    toast({
      tone: "success",
      title: `${product.name} ${product.is_enabled ? "disabled" : "enabled"}`,
    });
    await products.reload();
    await reload();
  };

  const save = async () => {
    const items = Object.entries(draft).map(([key, raw]) => {
      let parsed: unknown = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = raw;
      }
      const original = data?.items.find((s) => s.key === key);
      return { key, value: parsed, group: original?.group ?? "general", is_secret: false };
    });

    if (items.length === 0) {
      toast({ tone: "info", title: "No changes to save" });
      return;
    }

    setBusy(true);
    const result = await adminRequest("settings", "PATCH", items);
    setBusy(false);
    if (!result.ok) {
      toast({ tone: "error", title: "Could not save settings", description: result.message });
      return;
    }
    toast({ tone: "success", title: `Saved ${items.length} setting(s)` });
    setDraft({});
    await reload();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            Settings &amp; product controls
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Control AI product availability and database-backed configuration. All changes are audited.
          </p>
        </div>
        <Link href="/admin/plans" className="text-xs font-medium text-[var(--ui-brand)] hover:underline">
          Configure product usage limits →
        </Link>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Admin Profile (Email & Phone)"
            description="Update your administrator contact email and phone number."
          />
          <form onSubmit={saveProfile} className="space-y-3">
            <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
              <span>Full name</span>
              <Input
                required
                value={profileForm.full_name}
                onChange={(e) => setProfileForm((f) => ({ ...f, full_name: e.target.value }))}
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
              <span>Email address</span>
              <Input
                type="email"
                required
                value={profileForm.email}
                onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-[var(--ui-text-muted)]">
              <span>Phone number</span>
              <Input
                placeholder="+91 98765 43210"
                value={profileForm.phone}
                onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </label>
            <Button type="submit" loading={profileBusy}>
              Save Profile
            </Button>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Environment &amp; Credentials"
            description="All API keys (Gemma AI, SMTP Mail, Bunny Stream, Razorpay) are stored exclusively in backend/.env."
          />
          <p className="text-xs leading-relaxed text-[var(--ui-text-muted)]">
            For security, API keys and secrets are never stored or edited from the Admin UI. Update{" "}
            <code className="rounded bg-[var(--ui-surface-muted)] px-1.5 py-0.5 text-[var(--ui-text)]">
              backend/.env
            </code>{" "}
            on the server and restart the backend service to apply credential changes.
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="AI product availability"
          description="Enable or disable Resume Builder and Interview Coach across the student portal."
        />
        {products.loading ? (
          <SkeletonTable rows={2} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            {(products.data?.items ?? []).map((p) => (
              <div
                key={p.code}
                className="flex items-center justify-between gap-3 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--ui-text)]">{p.name}</p>
                  <p className="text-xs text-[var(--ui-text-subtle)]">{p.code}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={p.is_enabled ? "success" : "neutral"}>
                    {p.is_enabled ? "Enabled" : "Disabled"}
                  </Badge>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void toggleProduct(p)}
                  >
                    {p.is_enabled ? "Disable" : "Enable"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
        </Card>
      ) : error ? (
        <ErrorState description={error} onRetry={reload} />
      ) : (
        <Card>
          <CardHeader title="System settings" />
          <div className="space-y-4">
            {(data?.items ?? []).map((setting) => (
              <div
                key={setting.key}
                className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] p-4"
              >
                <div className="mb-2 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-sm font-medium text-[var(--ui-text)]">
                      {setting.key}
                    </p>
                    <p className="text-xs text-[var(--ui-text-subtle)]">
                      {setting.group} · updated{" "}
                      {new Date(setting.updated_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                  {setting.is_secret ? <Badge tone="warning">Secret (hidden)</Badge> : null}
                </div>
                <Textarea
                  rows={3}
                  disabled={setting.is_secret}
                  value={text(setting)}
                  onChange={(e) => setDraft({ ...draft, [setting.key]: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            ))}
            <div>
              <Button onClick={() => void save()} loading={busy}>
                Save changes
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

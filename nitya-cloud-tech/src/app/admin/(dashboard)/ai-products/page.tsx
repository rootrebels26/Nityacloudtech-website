"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Gift,
  History,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";

import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  ErrorState,
  Input,
  SkeletonTable,
  useToast,
} from "@/Components/ui";
import { adminRequest } from "@/lib/adminApi";

type Policy = {
  product_code: string;
  product_name: string;
  access_mode: string;
  previous_access_mode: string | null;
  free_starts_at: string | null;
  free_ends_at: string | null;
  trial_enabled: boolean;
  trial_paused: boolean;
  trial_duration_days: number;
  trial_resume_limit: number | null;
  trial_resume_downloads_limit: number | null;
  trial_interview_minutes: number | null;
  trial_once_per_user: boolean;
  note: string | null;
};

type UsageSummary = {
  product_code: string;
  source: string;
  status: string;
  policy_mode: string;
  resumes_used: number;
  resumes_limit: number | null;
  resumes_granted_remaining: number;
  resumes_remaining: number | null;
  downloads_used: number;
  downloads_limit: number | null;
  downloads_granted_remaining: number;
  downloads_remaining: number | null;
  minutes_used: number;
  minutes_limit: number | null;
  minutes_granted_remaining: number;
  minutes_remaining: number | null;
};

type StudentBalance = {
  id: number;
  email: string;
  full_name: string;
  role: string;
  resume: UsageSummary;
  interview: UsageSummary;
};

type GrantRow = {
  id: number;
  user_id: number;
  user_email: string | null;
  user_name: string | null;
  product_code: string;
  metric: string;
  quantity: number;
  remaining: number;
  reason: string;
  is_active: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

type LedgerRow = {
  id: number;
  user_id: number;
  user_email: string | null;
  product_code: string;
  metric: string;
  quantity: number;
  event_type: string;
  source: string | null;
  reason: string | null;
  created_at: string;
};

const ACCESS_MODE_LABELS: Record<string, { label: string; tone: "success" | "info" | "warning" | "danger" | "neutral" }> = {
  paid: { label: "Paid Only", tone: "neutral" },
  free_trial: { label: "Free Trial + Paid", tone: "info" },
  free_for_eligible: { label: "Free for Eligible", tone: "success" },
  free_for_all: { label: "Free for Everyone", tone: "success" },
  temporarily_free: { label: "Temporarily Free", tone: "warning" },
  disabled: { label: "Disabled", tone: "danger" },
};

function fmtLimit(val: number | null | undefined): string {
  return val === null || val === undefined ? "∞" : String(val);
}

function addDaysIso(days: number): { nowIso: string; endIso: string } {
  const now = Date.now();
  return {
    nowIso: new Date(now).toISOString(),
    endIso: new Date(now + days * 86400_000).toISOString(),
  };
}

export default function AdminAiProductsPage() {
  const { toast } = useToast();
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [balances, setBalances] = useState<StudentBalance[]>([]);
  const [grants, setGrants] = useState<GrantRow[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [grantTarget, setGrantTarget] = useState<StudentBalance | null>(null);
  const [grantForm, setGrantForm] = useState({
    product_code: "INTERVIEW_COACH",
    metric: "interview_minute",
    quantity: 30,
    reason: "",
    expires_days: "",
    confirm: false,
  });

  const [trialForm, setTrialForm] = useState({
    product_code: "RESUME_BUILDER",
    duration_days: 7,
    resumes_granted: 3,
    downloads_granted: 3,
    minutes_granted: 30,
    reason: "Admin courtesy trial",
  });

  const getAdminJson = async <T,>(path: string): Promise<{ ok: boolean; data?: T; message?: string }> => {
    const res = await fetch(`/api/admin/proxy/${path}`, { cache: "no-store" });
    if (res.status === 401) {
      window.location.href = "/admin/login";
      return { ok: false, message: "Session expired" };
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, message: json?.error?.message || "Request failed" };
    }
    return { ok: true, data: json as T };
  };

  const fetchBundle = useCallback(async (q = "") => {
    const [p, b, g, l] = await Promise.all([
      getAdminJson<{ items: Policy[] }>("ai-products/policies"),
      getAdminJson<{ items: StudentBalance[] }>(
        `ai-products/balances${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`,
      ),
      getAdminJson<{ items: GrantRow[] }>("ai-products/grants"),
      getAdminJson<{ items: LedgerRow[] }>("ai-products/ledger?limit=40"),
    ]);
    return { p, b, g, l };
  }, []);

  const loadAll = useCallback(
    async (q = "") => {
      setLoading(true);
      setError(null);
      const { p, b, g, l } = await fetchBundle(q);
      setLoading(false);
      if (!p.ok) {
        setError(p.message || "Admin access is required to manage AI product policies.");
        return;
      }
      setPolicies(p.data?.items ?? []);
      setBalances(b.data?.items ?? []);
      setGrants(g.data?.items ?? []);
      setLedger(l.data?.items ?? []);
    },
    [fetchBundle],
  );

  useEffect(() => {
    let active = true;
    void fetchBundle("").then(({ p, b, g, l }) => {
      if (!active) return;
      setLoading(false);
      if (!p.ok) {
        setError(p.message || "Admin access is required to manage AI product policies.");
        return;
      }
      setPolicies(p.data?.items ?? []);
      setBalances(b.data?.items ?? []);
      setGrants(g.data?.items ?? []);
      setLedger(l.data?.items ?? []);
    });
    return () => {
      active = false;
    };
  }, [fetchBundle]);

  const updatePolicy = async (policy: Policy) => {
    setBusyKey(policy.product_code);
    const res = await adminRequest(`ai-products/policies/${policy.product_code}`, "PATCH", {
      access_mode: policy.access_mode,
      free_starts_at: policy.free_starts_at || null,
      free_ends_at: policy.free_ends_at || null,
      trial_enabled: policy.trial_enabled,
      trial_paused: policy.trial_paused,
      trial_duration_days: Number(policy.trial_duration_days) || 7,
      trial_resume_limit:
        policy.trial_resume_limit === null ? null : Number(policy.trial_resume_limit),
      trial_resume_downloads_limit:
        policy.trial_resume_downloads_limit === null
          ? null
          : Number(policy.trial_resume_downloads_limit),
      trial_interview_minutes:
        policy.trial_interview_minutes === null ? null : Number(policy.trial_interview_minutes),
      trial_once_per_user: policy.trial_once_per_user,
      note: policy.note,
    });
    setBusyKey(null);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save policy", description: res.message });
      return;
    }
    toast({ tone: "success", title: `${policy.product_name} policy updated` });
    await loadAll(search);
  };

  const quickToggleFree = async (policy: Policy, targetMode: string) => {
    const patch: Record<string, unknown> = {
      access_mode: targetMode,
      note: `Quick admin toggle to ${targetMode}`,
    };
    if (targetMode === "temporarily_free") {
      const { nowIso, endIso } = addDaysIso(7);
      patch.free_starts_at = nowIso;
      patch.free_ends_at = endIso;
    }
    setBusyKey(policy.product_code);
    const res = await adminRequest(`ai-products/policies/${policy.product_code}`, "PATCH", patch);
    setBusyKey(null);
    if (!res.ok) {
      toast({ tone: "error", title: "Mode update failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: `${policy.product_name} set to ${targetMode}` });
    await loadAll(search);
  };

  const submitGrant = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!grantTarget) return;
    if (!grantForm.confirm) {
      setGrantForm((f) => ({ ...f, confirm: true }));
      return;
    }
    setBusyKey("grant");
    const expires_at =
      grantForm.expires_days && Number(grantForm.expires_days) > 0
        ? addDaysIso(Number(grantForm.expires_days)).endIso
        : null;
    const res = await adminRequest("ai-products/grants", "POST", {
      user_id: grantTarget.id,
      product_code: grantForm.product_code,
      metric: grantForm.metric,
      quantity: Number(grantForm.quantity),
      reason: grantForm.reason.trim(),
      expires_at,
      revocable: true,
    });
    setBusyKey(null);
    if (!res.ok) {
      toast({ tone: "error", title: "Grant failed", description: res.message });
      return;
    }
    toast({
      tone: "success",
      title: `Granted +${grantForm.quantity} to ${grantTarget.email}`,
    });
    setGrantTarget(null);
    setGrantForm((f) => ({ ...f, reason: "", confirm: false }));
    await loadAll(search);
  };

  const grantManualTrial = async () => {
    if (!grantTarget) return;
    setBusyKey("trial");
    const res = await adminRequest("ai-products/trials/grant", "POST", {
      user_id: grantTarget.id,
      product_code: trialForm.product_code,
      duration_days: Number(trialForm.duration_days) || 7,
      resumes_granted:
        trialForm.product_code === "RESUME_BUILDER" ? Number(trialForm.resumes_granted) : null,
      downloads_granted:
        trialForm.product_code === "RESUME_BUILDER" ? Number(trialForm.downloads_granted) : null,
      minutes_granted:
        trialForm.product_code === "INTERVIEW_COACH" ? Number(trialForm.minutes_granted) : null,
      reason: trialForm.reason.trim() || "Admin courtesy trial",
    });
    setBusyKey(null);
    if (!res.ok) {
      toast({ tone: "error", title: "Trial grant failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: `Trial activated for ${grantTarget.email}` });
    await loadAll(search);
  };

  const revokeGrant = async (grant: GrantRow) => {
    const res = await adminRequest(`ai-products/grants/${grant.id}/revoke`, "POST", {
      reason: "Revoked from Admin AI Access Console",
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not revoke", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Grant revoked cleanly" });
    await loadAll(search);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
            AI Products · Access Modes, Trials &amp; Student Grants
          </h1>
          <p className="mt-1 text-sm text-[var(--ui-text-muted)]">
            Platform admins automatically have Unlimited AI Access with zero quota deductions.
            Configure student trials, free modes, and auditable extra-credit grants here.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void loadAll(search)}>
          <RefreshCw size={14} /> Refresh
        </Button>
      </header>

      <Alert tone="info" title="Admin Unlimited Access Active">
        Your Admin account bypasses credit limits, resume download caps, and interview minute timers
        without consuming any student balance. Analytics remain logged under{" "}
        <code>admin_unlimited</code>.
      </Alert>

      {loading ? (
        <Card>
          <SkeletonTable rows={4} />
        </Card>
      ) : error ? (
        <ErrorState description={error} onRetry={() => void loadAll(search)} />
      ) : (
        <>
          {/* Product Access & Trial Policies */}
          <section className="grid gap-4 lg:grid-cols-2">
            {policies.map((policy) => {
              const modeInfo = ACCESS_MODE_LABELS[policy.access_mode] ?? {
                label: policy.access_mode,
                tone: "neutral" as const,
              };
              const isResume = policy.product_code === "RESUME_BUILDER";
              return (
                <Card key={policy.product_code} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-[var(--ui-text)]">
                          {policy.product_name}
                        </h2>
                        <Badge tone={modeInfo.tone}>{modeInfo.label}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ui-text-muted)]">
                        Code: {policy.product_code}
                        {policy.previous_access_mode
                          ? ` · Restores to "${policy.previous_access_mode}"`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyKey === policy.product_code}
                        onClick={() => void quickToggleFree(policy, "free_for_all")}
                      >
                        <Sparkles size={12} /> Free for All
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyKey === policy.product_code}
                        onClick={() => void quickToggleFree(policy, "temporarily_free")}
                      >
                        <Clock size={12} /> 7-Day Free
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyKey === policy.product_code}
                        onClick={() =>
                          void quickToggleFree(policy, policy.previous_access_mode || "paid")
                        }
                      >
                        <Lock size={12} /> Restore Paid
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Access mode
                      <select
                        value={policy.access_mode}
                        onChange={(e) =>
                          setPolicies((prev) =>
                            prev.map((p) =>
                              p.product_code === policy.product_code
                                ? { ...p, access_mode: e.target.value }
                                : p,
                            ),
                          )
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                      >
                        <option value="paid">Paid plans only</option>
                        <option value="free_trial">Free Trial + Paid</option>
                        <option value="free_for_eligible">Free for enrolled batch students</option>
                        <option value="free_for_all">Free for all logged-in students</option>
                        <option value="temporarily_free">Temporarily free (time-boxed)</option>
                        <option value="disabled">Disabled for students</option>
                      </select>
                    </label>
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Trial duration (days)
                      <Input
                        type="number"
                        min={1}
                        max={365}
                        value={policy.trial_duration_days}
                        onChange={(e) =>
                          setPolicies((prev) =>
                            prev.map((p) =>
                              p.product_code === policy.product_code
                                ? { ...p, trial_duration_days: Number(e.target.value) }
                                : p,
                            ),
                          )
                        }
                        className="mt-1"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    {isResume ? (
                      <>
                        <label className="text-xs text-[var(--ui-text-muted)]">
                          Trial resume generations
                          <Input
                            type="number"
                            min={0}
                            value={policy.trial_resume_limit ?? ""}
                            onChange={(e) =>
                              setPolicies((prev) =>
                                prev.map((p) =>
                                  p.product_code === policy.product_code
                                    ? {
                                        ...p,
                                        trial_resume_limit:
                                          e.target.value === "" ? null : Number(e.target.value),
                                      }
                                    : p,
                                ),
                              )
                            }
                            className="mt-1"
                          />
                        </label>
                        <label className="text-xs text-[var(--ui-text-muted)]">
                          Trial resume downloads
                          <Input
                            type="number"
                            min={0}
                            value={policy.trial_resume_downloads_limit ?? ""}
                            onChange={(e) =>
                              setPolicies((prev) =>
                                prev.map((p) =>
                                  p.product_code === policy.product_code
                                    ? {
                                        ...p,
                                        trial_resume_downloads_limit:
                                          e.target.value === "" ? null : Number(e.target.value),
                                      }
                                    : p,
                                ),
                              )
                            }
                            className="mt-1"
                          />
                        </label>
                      </>
                    ) : (
                      <label className="text-xs text-[var(--ui-text-muted)] sm:col-span-2">
                        Trial interview coach minutes
                        <Input
                          type="number"
                          min={0}
                          value={policy.trial_interview_minutes ?? ""}
                          onChange={(e) =>
                            setPolicies((prev) =>
                              prev.map((p) =>
                                p.product_code === policy.product_code
                                  ? {
                                      ...p,
                                      trial_interview_minutes:
                                        e.target.value === "" ? null : Number(e.target.value),
                                    }
                                  : p,
                              ),
                            )
                          }
                          className="mt-1"
                        />
                      </label>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-[var(--ui-text)]">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={policy.trial_enabled}
                        onChange={(e) =>
                          setPolicies((prev) =>
                            prev.map((p) =>
                              p.product_code === policy.product_code
                                ? { ...p, trial_enabled: e.target.checked }
                                : p,
                            ),
                          )
                        }
                      />
                      Trials enabled
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={policy.trial_paused}
                        onChange={(e) =>
                          setPolicies((prev) =>
                            prev.map((p) =>
                              p.product_code === policy.product_code
                                ? { ...p, trial_paused: e.target.checked }
                                : p,
                            ),
                          )
                        }
                      />
                      Pause new trials
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={policy.trial_once_per_user}
                        onChange={(e) =>
                          setPolicies((prev) =>
                            prev.map((p) =>
                              p.product_code === policy.product_code
                                ? { ...p, trial_once_per_user: e.target.checked }
                                : p,
                            ),
                          )
                        }
                      />
                      Once per account
                    </label>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={busyKey === policy.product_code}
                      onClick={() => void updatePolicy(policy)}
                    >
                      <CheckCircle2 size={14} /> Save {policy.product_name} policy
                    </Button>
                  </div>
                </Card>
              );
            })}
          </section>

          {/* Student Balance Directory & Quick Grant Picker */}
          <Card className="space-y-4">
            <CardHeader
              title="Student balances & extra quota grants"
              description="Inspect remaining Resume generations, downloads, Interview Coach minutes, and grant extra credits with a mandatory audit reason."
              actions={
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void loadAll(search);
                  }}
                  className="flex gap-2"
                >
                  <div className="relative">
                    <Search
                      size={13}
                      className="pointer-events-none absolute left-2.5 top-2.5 text-[var(--ui-text-muted)]"
                    />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search student email or name"
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <Button type="submit" size="sm" variant="secondary">
                    Search
                  </Button>
                </form>
              }
            />

            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="border-b border-[var(--ui-border)] text-left text-xs uppercase text-[var(--ui-text-muted)]">
                  <tr>
                    <th className="py-2 pr-3">Account</th>
                    <th className="py-2 pr-3">Resume Builder</th>
                    <th className="py-2 pr-3">Resume Downloads</th>
                    <th className="py-2 pr-3">Interview Coach</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border)]">
                  {balances.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-[var(--ui-text)]">{u.full_name}</p>
                        <p className="text-xs text-[var(--ui-text-muted)]">
                          {u.email} · {u.role}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        <Badge tone={u.resume.status === "inactive" ? "neutral" : "info"}>
                          {u.resume.source}
                        </Badge>
                        <p className="mt-1 text-[var(--ui-text-muted)]">
                          Remaining:{" "}
                          <strong className="text-[var(--ui-text)]">
                            {fmtLimit(u.resume.resumes_remaining)}
                          </strong>{" "}
                          (used {u.resume.resumes_used})
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-[var(--ui-text-muted)]">
                        Remaining:{" "}
                        <strong className="text-[var(--ui-text)]">
                          {fmtLimit(u.resume.downloads_remaining)}
                        </strong>{" "}
                        (used {u.resume.downloads_used})
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        <Badge tone={u.interview.status === "inactive" ? "neutral" : "success"}>
                          {u.interview.source}
                        </Badge>
                        <p className="mt-1 text-[var(--ui-text-muted)]">
                          Minutes left:{" "}
                          <strong className="text-[var(--ui-text)]">
                            {fmtLimit(u.interview.minutes_remaining)}
                          </strong>{" "}
                          (used {u.interview.minutes_used})
                        </p>
                      </td>
                      <td className="py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setGrantTarget(u);
                            setGrantForm((f) => ({ ...f, confirm: false }));
                          }}
                        >
                          <Gift size={13} /> Grant / Trial
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {balances.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-xs text-[var(--ui-text-muted)]">
                        No matching student/instructor accounts.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Grant Drawer Card when a user is selected */}
          {grantTarget ? (
            <Card className="border-[var(--ui-accent)]/50 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[var(--ui-text)]">
                    Manage Entitlements for {grantTarget.full_name} ({grantTarget.email})
                  </h3>
                  <p className="text-xs text-[var(--ui-text-muted)]">
                    Extra grants add immediately to student balances and notify the student.
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setGrantTarget(null)}>
                  Close
                </Button>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <form onSubmit={submitGrant} className="space-y-3 rounded-xl border border-[var(--ui-border)] p-4">
                  <p className="text-sm font-semibold text-[var(--ui-text)]">
                    Grant extra AI credits / interview minutes
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Product
                      <select
                        value={grantForm.product_code}
                        onChange={(e) => {
                          const p = e.target.value;
                          setGrantForm((f) => ({
                            ...f,
                            product_code: p,
                            metric: p === "INTERVIEW_COACH" ? "interview_minute" : "resume_generated",
                            quantity: p === "INTERVIEW_COACH" ? 30 : 5,
                            confirm: false,
                          }));
                        }}
                        className="mt-1 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                      >
                        <option value="INTERVIEW_COACH">AI Interview Coach</option>
                        <option value="RESUME_BUILDER">AI Resume Builder</option>
                      </select>
                    </label>
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Metric
                      <select
                        value={grantForm.metric}
                        onChange={(e) =>
                          setGrantForm((f) => ({ ...f, metric: e.target.value, confirm: false }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                      >
                        {grantForm.product_code === "INTERVIEW_COACH" ? (
                          <option value="interview_minute">Interview Minutes</option>
                        ) : (
                          <>
                            <option value="resume_generated">Resume Generations</option>
                            <option value="resume_download">Resume Downloads</option>
                          </>
                        )}
                      </select>
                    </label>
                  </div>

                  {/* Quick preset buttons */}
                  <div className="flex flex-wrap gap-1.5">
                    {(grantForm.product_code === "INTERVIEW_COACH"
                      ? [15, 30, 60]
                      : [2, 5, 10]
                    ).map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant={grantForm.quantity === preset ? "primary" : "secondary"}
                        onClick={() =>
                          setGrantForm((f) => ({ ...f, quantity: preset, confirm: false }))
                        }
                      >
                        +{preset} {grantForm.product_code === "INTERVIEW_COACH" ? "min" : "credits"}
                      </Button>
                    ))}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Quantity
                      <Input
                        type="number"
                        min={1}
                        max={10000}
                        required
                        value={grantForm.quantity}
                        onChange={(e) =>
                          setGrantForm((f) => ({
                            ...f,
                            quantity: Number(e.target.value),
                            confirm: false,
                          }))
                        }
                        className="mt-1"
                      />
                    </label>
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Expires in (days, optional)
                      <Input
                        type="number"
                        min={1}
                        max={365}
                        placeholder="No expiry"
                        value={grantForm.expires_days}
                        onChange={(e) =>
                          setGrantForm((f) => ({
                            ...f,
                            expires_days: e.target.value,
                            confirm: false,
                          }))
                        }
                        className="mt-1"
                      />
                    </label>
                  </div>

                  <label className="block text-xs text-[var(--ui-text-muted)]">
                    Mandatory audit reason
                    <Input
                      required
                      minLength={3}
                      placeholder="e.g. Mock placement prep bonus / Compensation for outage"
                      value={grantForm.reason}
                      onChange={(e) =>
                        setGrantForm((f) => ({ ...f, reason: e.target.value, confirm: false }))
                      }
                      className="mt-1"
                    />
                  </label>

                  {grantForm.confirm ? (
                    <Alert tone="warning" title="Confirm entitlement grant">
                      Click Confirm Grant again to credit +{grantForm.quantity}{" "}
                      {grantForm.metric.replace("_", " ")} to {grantTarget.email}.
                    </Alert>
                  ) : null}

                  <Button type="submit" disabled={busyKey === "grant"}>
                    <Plus size={14} />{" "}
                    {grantForm.confirm ? "Confirm Grant Now" : "Grant Extra Access"}
                  </Button>
                </form>

                <div className="space-y-3 rounded-xl border border-[var(--ui-border)] p-4">
                  <p className="text-sm font-semibold text-[var(--ui-text)]">
                    Manual free trial override
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Product
                      <select
                        value={trialForm.product_code}
                        onChange={(e) =>
                          setTrialForm((f) => ({ ...f, product_code: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-2.5 py-2 text-sm text-[var(--ui-text)]"
                      >
                        <option value="RESUME_BUILDER">Resume Builder</option>
                        <option value="INTERVIEW_COACH">Interview Coach</option>
                      </select>
                    </label>
                    <label className="text-xs text-[var(--ui-text-muted)]">
                      Trial days
                      <Input
                        type="number"
                        min={1}
                        max={365}
                        value={trialForm.duration_days}
                        onChange={(e) =>
                          setTrialForm((f) => ({ ...f, duration_days: Number(e.target.value) }))
                        }
                        className="mt-1"
                      />
                    </label>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {trialForm.product_code === "RESUME_BUILDER" ? (
                      <>
                        <label className="text-xs text-[var(--ui-text-muted)]">
                          Resumes limit
                          <Input
                            type="number"
                            min={0}
                            value={trialForm.resumes_granted}
                            onChange={(e) =>
                              setTrialForm((f) => ({
                                ...f,
                                resumes_granted: Number(e.target.value),
                              }))
                            }
                            className="mt-1"
                          />
                        </label>
                        <label className="text-xs text-[var(--ui-text-muted)]">
                          Downloads limit
                          <Input
                            type="number"
                            min={0}
                            value={trialForm.downloads_granted}
                            onChange={(e) =>
                              setTrialForm((f) => ({
                                ...f,
                                downloads_granted: Number(e.target.value),
                              }))
                            }
                            className="mt-1"
                          />
                        </label>
                      </>
                    ) : (
                      <label className="text-xs text-[var(--ui-text-muted)] sm:col-span-2">
                        Interview minutes
                        <Input
                          type="number"
                          min={0}
                          value={trialForm.minutes_granted}
                          onChange={(e) =>
                            setTrialForm((f) => ({
                              ...f,
                              minutes_granted: Number(e.target.value),
                            }))
                          }
                          className="mt-1"
                        />
                      </label>
                    )}
                  </div>
                  <label className="block text-xs text-[var(--ui-text-muted)]">
                    Reason
                    <Input
                      value={trialForm.reason}
                      onChange={(e) => setTrialForm((f) => ({ ...f, reason: e.target.value }))}
                      className="mt-1"
                    />
                  </label>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={busyKey === "trial"}
                    onClick={() => void grantManualTrial()}
                  >
                    <ShieldCheck size={14} /> Activate / Reset Trial
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}

          {/* Active & Historical Grants + Immutable Ledger */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="space-y-3">
              <CardHeader
                title="Issued entitlement grants"
                description="Revocable student & bonus grants."
              />
              <div className="max-h-80 overflow-y-auto divide-y divide-[var(--ui-border)] text-xs">
                {grants.map((g) => (
                  <div key={g.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--ui-text)] truncate">
                        {g.user_email} · +{g.quantity} {g.metric.replace("_", " ")} (
                        {g.remaining} left)
                      </p>
                      <p className="text-[var(--ui-text-muted)] truncate">{g.reason}</p>
                    </div>
                    {g.is_active ? (
                      <Button size="sm" variant="secondary" onClick={() => void revokeGrant(g)}>
                        <Trash2 size={12} /> Revoke
                      </Button>
                    ) : (
                      <Badge tone="neutral">{g.revoked_at ? "Revoked" : "Used/Expired"}</Badge>
                    )}
                  </div>
                ))}
                {grants.length === 0 ? (
                  <p className="py-6 text-center text-[var(--ui-text-muted)]">
                    No manual grants issued yet.
                  </p>
                ) : null}
              </div>
            </Card>

            <Card className="space-y-3">
              <CardHeader
                title="Immutable usage & entitlement ledger"
                description="Purchase, trial, grant, deduction, revocation, and admin events."
              />
              <div className="max-h-80 overflow-y-auto divide-y divide-[var(--ui-border)] text-xs">
                {ledger.map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--ui-text)] truncate">
                        {row.user_email ?? `User #${row.user_id}`} · {row.event_type}
                      </p>
                      <p className="text-[var(--ui-text-muted)] truncate">
                        {row.product_code} · {row.metric}
                        {row.reason ? ` — ${row.reason}` : ""}
                      </p>
                    </div>
                    <Badge
                      tone={
                        row.event_type === "admin_grant" || row.event_type === "purchase"
                          ? "success"
                          : row.event_type === "revocation"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      <History size={10} /> {row.quantity}
                    </Badge>
                  </div>
                ))}
                {ledger.length === 0 ? (
                  <p className="py-6 text-center text-[var(--ui-text-muted)]">
                    Ledger is empty.
                  </p>
                ) : null}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

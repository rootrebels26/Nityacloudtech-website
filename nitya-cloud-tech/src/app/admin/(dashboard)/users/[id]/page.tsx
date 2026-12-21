"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Award,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Gift,
  GraduationCap,
  KeyRound,
  MessageSquare,
  Mic,
  Save,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  UserX,
} from "lucide-react";

import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  Input,
  SkeletonTable,
  StatCard,
  Textarea,
  useToast,
} from "@/Components/ui";
import { adminRequest, inr, useAdminApi } from "@/lib/adminApi";

type UsageBucket = {
  plan: string | null;
  source: string;
  status: string;
  policy_mode: string;
  expires_at: string | null;
  resumes_used: number;
  resumes_limit: number | null;
  resumes_remaining: number | null;
  downloads_used: number;
  downloads_limit: number | null;
  downloads_remaining: number | null;
  minutes_used: number;
  minutes_limit: number | null;
  minutes_remaining: number | null;
};

type StudentProfileRes = {
  user: {
    id: number;
    email: string;
    full_name: string;
    phone: string | null;
    role: string;
    is_active: boolean;
    must_change_password: boolean;
    admin_notes: string | null;
    created_at: string;
    last_login_at: string | null;
  };
  enrollments: {
    id: number;
    course_id: number;
    course_title: string | null;
    course_slug: string | null;
    batch_id: number | null;
    batch_name: string | null;
    status: string;
    enrolled_at: string;
    access_expires_at: string | null;
  }[];
  subscriptions: {
    id: number;
    plan_id: number;
    plan_name: string | null;
    status: string;
    source: string;
    current_period_end: string;
  }[];
  payments: {
    id: number;
    order_ref: string;
    status: string;
    subtotal_inr: number;
    discount_inr: number;
    total_inr: number;
    payment_method: string | null;
    razorpay_payment_id: string | null;
    items: string[];
    created_at: string;
    paid_at: string | null;
  }[];
  coupons: {
    id: number;
    code: string;
    order_ref: string;
    discount_inr: number;
    redeemed_at: string;
  }[];
  trials: {
    id: number;
    product_code: string;
    status: string;
    started_at: string;
    ends_at: string;
    resumes_granted: number | null;
    resumes_used: number;
    minutes_granted: number | null;
    minutes_used: number;
    revoked_at: string | null;
    revoke_reason: string | null;
  }[];
  entitlement_grants: {
    id: number;
    product_code: string;
    metric: string;
    quantity: number;
    remaining: number;
    grant_type: string;
    reason: string;
    starts_at: string;
    expires_at: string | null;
    revocable: boolean;
    revoked_at: string | null;
    created_at: string;
  }[];
  usage_ledger: {
    id: number;
    product_code: string;
    metric: string;
    quantity: number;
    event_type: string;
    source: string | null;
    reason: string | null;
    created_at: string;
  }[];
  chat_memberships: {
    id: number;
    course_id: number;
    batch_id: number | null;
    batch_name: string | null;
    title: string;
    slug: string;
    room_type: string;
    is_locked: boolean;
    last_read_message_id: number;
  }[];
  activity_history: {
    id: number;
    action: string;
    entity_type: string | null;
    entity_id: string | null;
    created_at: string;
  }[];
  usage: {
    RESUME_BUILDER: UsageBucket;
    INTERVIEW_COACH: UsageBucket;
  };
  counts: { resumes: number; interviews: number; total_paid: number };
};

type TabKey =
  | "overview"
  | "enrollments"
  | "payments"
  | "courses"
  | "certificates"
  | "resume"
  | "interview"
  | "coupons"
  | "entitlements"
  | "chats"
  | "activity";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "enrollments", label: "Enrollments" },
  { key: "payments", label: "Payments" },
  { key: "courses", label: "Courses" },
  { key: "certificates", label: "Certificates" },
  { key: "resume", label: "AI Resume Usage" },
  { key: "interview", label: "AI Interview Usage" },
  { key: "coupons", label: "Coupons" },
  { key: "entitlements", label: "Credits & Entitlements" },
  { key: "chats", label: "Chat Memberships" },
  { key: "activity", label: "Activity History" },
];

type StudentCertRow = {
  id: number;
  course_id: number;
  course_title: string;
  certificate_code: string;
  notes: string | null;
  has_file?: boolean;
  download_url?: string | null;
  issued_at: string;
};

type CourseOpt = { id: number; title: string };
type BatchOpt = { id: number; course_id: number; name: string };
type PlanOpt = { id: number; name: string };

export default function AdminStudentDetailPage() {
  const { toast } = useToast();
  const params = useParams<{ id: string }>();
  const userId = Number(params.id);

  const { data, error, loading, reload } = useAdminApi<StudentProfileRes>(`users/${userId}`, [
    userId,
  ]);
  const courses = useAdminApi<{ items: CourseOpt[] }>("courses");
  const batches = useAdminApi<{ items: BatchOpt[] }>("courses/batches");
  const plans = useAdminApi<{ items: PlanOpt[] }>("plans");

  const [tab, setTab] = useState<TabKey>("overview");
  const [studentCerts, setStudentCerts] = useState<StudentCertRow[] | null>(null);
  const [certCourseId, setCertCourseId] = useState("");
  const [certNotes, setCertNotes] = useState("");
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certBusy, setCertBusy] = useState(false);
  const derivedProfile = {
    full_name: data?.user.full_name ?? "",
    phone: data?.user.phone ?? "",
    admin_notes: data?.user.admin_notes ?? "",
  };
  const [profileDraft, setProfileDraft] = useState<typeof derivedProfile | null>(null);
  const profileForm = profileDraft ?? derivedProfile;
  const setProfileForm = (next: typeof derivedProfile) => setProfileDraft(next);
  const [savingProfile, setSavingProfile] = useState(false);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const [assignCourseId, setAssignCourseId] = useState("");
  const [assignBatchId, setAssignBatchId] = useState("");
  const [assignDays, setAssignDays] = useState("");
  const [grantPlanId, setGrantPlanId] = useState("");

  const [grantForm, setGrantForm] = useState({
    product_code: "INTERVIEW_COACH",
    metric: "interview_minute",
    quantity: 30,
    reason: "Admin courtesy grant",
    expires_days: "",
  });
  const [trialForm, setTrialForm] = useState({
    product_code: "INTERVIEW_COACH",
    duration_days: 7,
    minutes: 30,
    resumes: 3,
    reason: "Admin manual trial activation",
  });

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingProfile(true);
    const res = await adminRequest(`users/${userId}`, "PATCH", {
      full_name: profileForm.full_name.trim(),
      phone: profileForm.phone.trim(),
      admin_notes: profileForm.admin_notes,
    });
    setSavingProfile(false);
    if (!res.ok) {
      toast({ tone: "error", title: "Could not save profile", description: res.message });
      return;
    }
    setProfileDraft(null);
    toast({ tone: "success", title: "Student profile & admin notes saved" });
    await reload();
  };

  const toggleActive = async () => {
    if (!data?.user) return;
    const res = await adminRequest(`users/${userId}`, "PATCH", {
      is_active: !data.user.is_active,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Status update failed", description: res.message });
      return;
    }
    toast({
      tone: "success",
      title: data.user.is_active ? "Student account suspended" : "Student account activated",
    });
    await reload();
  };

  const resetPassword = async () => {
    const res = await adminRequest(`users/${userId}/reset-password`, "POST", {});
    if (!res.ok) {
      toast({ tone: "error", title: "Reset failed", description: res.message });
      return;
    }
    const pwd = (res.data as { temporary_password?: string })?.temporary_password ?? "";
    setTempPassword(pwd);
    toast({ tone: "success", title: "Temporary password generated" });
  };

  const assignCourse = async () => {
    if (!assignCourseId) return;
    const res = await adminRequest(`users/${userId}/enrollments`, "POST", {
      course_id: Number(assignCourseId),
      batch_id: assignBatchId ? Number(assignBatchId) : undefined,
      days: assignDays ? Number(assignDays) : undefined,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Enrollment failed", description: res.message });
      return;
    }
    setAssignCourseId("");
    setAssignBatchId("");
    setAssignDays("");
    toast({ tone: "success", title: "Course enrolled" });
    await reload();
  };

  const updateEnrollment = async (
    eid: number,
    payload: { batch_id?: number; status?: string; extend_days?: number },
    msg: string,
  ) => {
    const res = await adminRequest(`users/${userId}/enrollments/${eid}`, "PATCH", payload);
    if (!res.ok) {
      toast({ tone: "error", title: "Update failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: msg });
    await reload();
  };

  const quickGrantMinutes = async (minutes: number) => {
    const res = await adminRequest("ai-products/grants", "POST", {
      user_id: userId,
      product_code: "INTERVIEW_COACH",
      metric: "interview_minute",
      quantity: minutes,
      grant_type: "admin_grant",
      reason: `Quick +${minutes} interview minutes grant from Student Profile`,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Grant failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: `Granted +${minutes} Interview Coach minutes` });
    await reload();
  };

  const submitCustomGrant = async (event: React.FormEvent) => {
    event.preventDefault();
    const res = await adminRequest("ai-products/grants", "POST", {
      user_id: userId,
      product_code: grantForm.product_code,
      metric: grantForm.metric,
      quantity: Number(grantForm.quantity),
      grant_type: "admin_grant",
      reason: grantForm.reason.trim() || "Admin grant",
      expires_at: grantForm.expires_days
        ? new Date(Date.now() + Number(grantForm.expires_days) * 86400 * 1000).toISOString()
        : undefined,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Grant failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Entitlement grant recorded" });
    await reload();
  };

  const revokeGrant = async (grantId: number) => {
    const res = await adminRequest(`ai-products/grants/${grantId}/revoke`, "POST", {
      reason: "Revoked from Admin Student Detail",
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Revoke failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Grant revoked" });
    await reload();
  };

  const submitManualTrial = async (event: React.FormEvent) => {
    event.preventDefault();
    const res = await adminRequest("ai-products/trials/grant", "POST", {
      user_id: userId,
      product_code: trialForm.product_code,
      duration_days: Number(trialForm.duration_days),
      trial_minutes:
        trialForm.product_code === "INTERVIEW_COACH" ? Number(trialForm.minutes) : undefined,
      trial_resumes:
        trialForm.product_code === "RESUME_BUILDER" ? Number(trialForm.resumes) : undefined,
      reason: trialForm.reason.trim() || "Admin manual trial",
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Trial activation failed", description: res.message });
      return;
    }
    toast({ tone: "success", title: "Manual trial activated" });
    await reload();
  };

  const loadStudentCertificates = async () => {
    const res = await fetch(`/api/user/proxy/lms/admin/users/${userId}/certificates`, {
      cache: "no-store",
    });
    if (res.ok) {
      const json = (await res.json()) as { items?: StudentCertRow[] };
      setStudentCerts(json.items ?? []);
    }
  };

  const uploadCertificatePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certCourseId || !certFile) {
      toast({ tone: "error", title: "Select a course and a PDF certificate file" });
      return;
    }
    setCertBusy(true);
    try {
      const fd = new FormData();
      fd.append("user_id", String(userId));
      fd.append("course_id", certCourseId);
      if (certNotes.trim()) fd.append("notes", certNotes.trim());
      fd.append("file", certFile);
      const res = await fetch("/api/user/proxy/lms/certificates/upload", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      if (!res.ok) {
        toast({
          tone: "error",
          title: "Certificate upload failed",
          description: json.error?.message || "Please check that the file is a valid PDF.",
        });
        return;
      }
      toast({ tone: "success", title: "Certificate PDF uploaded for student" });
      setCertNotes("");
      setCertFile(null);
      await loadStudentCertificates();
    } finally {
      setCertBusy(false);
    }
  };

  const deleteStudentCertificate = async (certId: number) => {
    const res = await fetch(`/api/user/proxy/lms/certificates/${certId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Could not delete certificate" });
      return;
    }
    toast({ tone: "success", title: "Certificate removed" });
    await loadStudentCertificates();
  };

  const grantSubscriptionPlan = async () => {
    if (!grantPlanId) return;
    const res = await adminRequest(`users/${userId}/subscriptions`, "POST", {
      plan_id: Number(grantPlanId),
      days: 30,
    });
    if (!res.ok) {
      toast({ tone: "error", title: "Subscription grant failed", description: res.message });
      return;
    }
    setGrantPlanId("");
    toast({ tone: "success", title: "30-day plan granted" });
    await reload();
  };

  if (loading) {
    return (
      <Card>
        <SkeletonTable rows={6} />
      </Card>
    );
  }
  if (error || !data) {
    return <ErrorState description={error ?? "Student not found."} onRetry={reload} />;
  }

  const u = data.user;
  const rb = data.usage.RESUME_BUILDER;
  const ic = data.usage.INTERVIEW_COACH;
  const allBatches = batches.data?.items ?? [];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin/users" className="text-xs font-medium text-[var(--ui-brand)] hover:underline">
            ← Back to Student &amp; User Directory
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--ui-text)]">
              {u.full_name}
            </h1>
            <Badge tone="neutral">#{u.id}</Badge>
            <Badge tone="brand">{u.role}</Badge>
            <Badge tone={u.is_active ? "success" : "danger"}>
              {u.is_active ? "Active" : "Suspended"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[var(--ui-text-muted)]">
            {u.email} {u.phone ? `· ${u.phone}` : ""} · Joined{" "}
            {new Date(u.created_at).toLocaleDateString("en-IN")}
            {u.last_login_at
              ? ` · Last login ${new Date(u.last_login_at).toLocaleString("en-IN")}`
              : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => void resetPassword()}>
            <KeyRound size={14} /> Reset Password
          </Button>
          <Button
            size="sm"
            variant={u.is_active ? "danger" : "primary"}
            onClick={() => void toggleActive()}
          >
            {u.is_active ? (
              <>
                <UserX size={14} /> Suspend Account
              </>
            ) : (
              <>
                <UserCheck size={14} /> Activate Account
              </>
            )}
          </Button>
        </div>
      </header>

      {tempPassword ? (
        <Alert tone="warning" title="One-time temporary password (copy now)">
          <span className="font-mono font-semibold">{tempPassword}</span> — User will be forced to
          rotate password on next sign in.
        </Alert>
      ) : null}

      {/* Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Paid Revenue"
          value={inr(data.counts.total_paid)}
          hint={`${data.payments.length} orders · ${data.coupons.length} coupons used`}
          icon={<CreditCard size={16} />}
        />
        <StatCard
          label="Active Enrollments"
          value={data.enrollments.filter((e) => e.status === "active").length}
          hint={`${data.chat_memberships.length} batch group chats`}
          icon={<GraduationCap size={16} />}
        />
        <StatCard
          label="Resume Builder Balance"
          value={rb.resumes_remaining === null ? "Unlimited" : `${rb.resumes_remaining} left`}
          hint={`${rb.resumes_used} used · ${rb.downloads_remaining ?? "∞"} downloads left`}
          icon={<FileText size={16} />}
        />
        <StatCard
          label="Interview Coach Balance"
          value={ic.minutes_remaining === null ? "Unlimited" : `${ic.minutes_remaining} min`}
          hint={`${ic.minutes_used} min used · ${data.counts.interviews} sessions`}
          icon={<Mic size={16} />}
        />
      </section>

      {/* 10-Tab Strip */}
      <nav className="flex flex-wrap gap-1.5 border-b border-[var(--ui-border)] pb-2">
        {TABS.filter((t) => t.key !== "certificates" || u.role === "USER").map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-[var(--ui-radius-sm)] px-3 py-1.5 text-xs font-medium transition ${
              tab === t.key
                ? "bg-[var(--ui-brand)] text-white"
                : "text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-muted)] hover:text-[var(--ui-text)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Tab 1: Overview & Admin Notes */}
      {tab === "overview" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Student Profile &amp; Internal Admin Notes"
              description="Update permitted student contact info and internal support/ERP notes."
            />
            <form onSubmit={saveProfile} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--ui-text)]">
                  Full Name
                </label>
                <Input
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--ui-text)]">
                  Phone Number
                </label>
                <Input
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  placeholder="+91 …"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--ui-text)]">
                  Internal Admin Notes (hidden from student)
                </label>
                <Textarea
                  rows={4}
                  value={profileForm.admin_notes}
                  onChange={(e) => setProfileForm({ ...profileForm, admin_notes: e.target.value })}
                  placeholder="Counseling notes, batch transfer context, scholarship notes…"
                />
              </div>
              <Button type="submit" size="sm" loading={savingProfile}>
                <Save size={14} /> Save Profile &amp; Notes
              </Button>
            </form>
          </Card>

          <Card>
            <CardHeader title="Quick Actions — Extra Interview Minutes" />
            <p className="mb-3 text-xs text-[var(--ui-text-muted)]">
              Grant bonus minutes directly into the auditable entitlement ledger without creating fake payment rows.
            </p>
            <div className="flex flex-wrap gap-2">
              {[15, 30, 60, 120].map((m) => (
                <Button key={m} size="sm" variant="secondary" onClick={() => void quickGrantMinutes(m)}>
                  <Gift size={13} /> +{m} min
                </Button>
              ))}
            </div>
            <div className="mt-5 border-t border-[var(--ui-border)] pt-4 space-y-2 text-xs">
              <p className="font-semibold text-[var(--ui-text)]">Active AI Entitlement Sources</p>
              <div className="flex justify-between">
                <span className="text-[var(--ui-text-muted)]">Resume Builder</span>
                <Badge tone="neutral">
                  {rb.source} ({rb.policy_mode})
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--ui-text-muted)]">Interview Coach</span>
                <Badge tone="neutral">
                  {ic.source} ({ic.policy_mode})
                </Badge>
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Tab 2 & Tab 4: Enrollments & Courses */}
      {tab === "enrollments" || tab === "courses" ? (
        <Card>
          <CardHeader
            title="Enrolled Courses &amp; Batch Assignment"
            description="Assign new courses, transfer cohorts, extend access, or suspend/reactivate seats."
          />
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-3">
            <select
              value={assignCourseId}
              onChange={(e) => {
                setAssignCourseId(e.target.value);
                setAssignBatchId("");
              }}
              className="h-9 flex-1 min-w-[200px] rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
            >
              <option value="">Select course to enroll…</option>
              {(courses.data?.items ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            {assignCourseId ? (
              <select
                value={assignBatchId}
                onChange={(e) => setAssignBatchId(e.target.value)}
                className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2.5 text-xs text-[var(--ui-text)]"
              >
                <option value="">Default batch</option>
                {allBatches
                  .filter((b) => b.course_id === Number(assignCourseId))
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
              </select>
            ) : null}
            <Input
              type="number"
              min={1}
              placeholder="Days (optional)"
              value={assignDays}
              onChange={(e) => setAssignDays(e.target.value)}
              className="max-w-[130px]"
            />
            <Button size="sm" onClick={() => void assignCourse()} disabled={!assignCourseId}>
              Enroll Student
            </Button>
          </div>

          {data.enrollments.length === 0 ? (
            <EmptyState title="No enrollments yet" description="Assign a course above." />
          ) : (
            <div className="divide-y divide-[var(--ui-border)] text-xs">
              {data.enrollments.map((en) => {
                const courseBatches = allBatches.filter((b) => b.course_id === en.course_id);
                return (
                  <div
                    key={en.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-medium text-[var(--ui-text)]">
                        {en.course_title ?? `Course #${en.course_id}`}
                      </p>
                      <p className="text-[11px] text-[var(--ui-text-muted)]">
                        Enrolled {new Date(en.enrolled_at).toLocaleDateString("en-IN")}
                        {en.access_expires_at
                          ? ` · Expires ${new Date(en.access_expires_at).toLocaleDateString("en-IN")}`
                          : " · Lifetime access"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {courseBatches.length > 0 ? (
                        <select
                          value={en.batch_id ?? ""}
                          onChange={(e) => {
                            if (e.target.value) {
                              void updateEnrollment(
                                en.id,
                                { batch_id: Number(e.target.value) },
                                "Batch updated",
                              );
                            }
                          }}
                          className="h-8 rounded border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                        >
                          <option value="">Default batch</option>
                          {courseBatches.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      ) : null}
                      <Badge tone={en.status === "active" ? "success" : "danger"}>{en.status}</Badge>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          void updateEnrollment(
                            en.id,
                            { extend_days: 30 },
                            "Access extended by 30 days",
                          )
                        }
                      >
                        +30d
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          void updateEnrollment(
                            en.id,
                            { status: en.status === "active" ? "suspended" : "active" },
                            en.status === "active" ? "Enrollment suspended" : "Enrollment activated",
                          )
                        }
                      >
                        {en.status === "active" ? "Suspend" : "Activate"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : null}

      {/* Tab 3: Payments */}
      {tab === "payments" ? (
        <Card>
          <CardHeader title="Order &amp; Payment History" />
          {data.payments.length === 0 ? (
            <EmptyState title="No orders recorded" description="Student orders appear here." />
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-xs">
                <thead className="border-b border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-left uppercase text-[var(--ui-text-subtle)]">
                  <tr>
                    <th className="px-3 py-2">Order Ref</th>
                    <th className="px-3 py-2">Items</th>
                    <th className="px-3 py-2">Original</th>
                    <th className="px-3 py-2">Discount</th>
                    <th className="px-3 py-2">Total Paid</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ui-border)]">
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono text-[var(--ui-text)]">{p.order_ref}</td>
                      <td className="px-3 py-2 text-[var(--ui-text)]">{p.items.join(", ") || "—"}</td>
                      <td className="px-3 py-2 text-[var(--ui-text-muted)]">{inr(p.subtotal_inr)}</td>
                      <td className="px-3 py-2 text-amber-500">{p.discount_inr > 0 ? `-${inr(p.discount_inr)}` : "—"}</td>
                      <td className="px-3 py-2 font-semibold text-[var(--ui-text)]">{inr(p.total_inr)}</td>
                      <td className="px-3 py-2">
                        <Badge tone={p.status === "paid" ? "success" : p.status === "failed" ? "danger" : "warning"}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-[var(--ui-text-subtle)]">
                        {new Date(p.paid_at ?? p.created_at).toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {/* Tab 5: AI Resume Usage */}
      {tab === "resume" ? (
        <Card>
          <CardHeader title="AI Resume Builder Usage &amp; Quotas" />
          <div className="grid gap-3 sm:grid-cols-3 text-xs mb-4">
            <div className="rounded border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Resume Generations</p>
              <p className="mt-1 text-lg font-semibold text-[var(--ui-text)]">
                {rb.resumes_used} used / {rb.resumes_remaining === null ? "∞" : `${rb.resumes_remaining} left`}
              </p>
            </div>
            <div className="rounded border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Resume Downloads</p>
              <p className="mt-1 text-lg font-semibold text-[var(--ui-text)]">
                {rb.downloads_used} used / {rb.downloads_remaining === null ? "∞" : `${rb.downloads_remaining} left`}
              </p>
            </div>
            <div className="rounded border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Saved Documents</p>
              <p className="mt-1 text-lg font-semibold text-[var(--ui-text)]">{data.counts.resumes}</p>
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            {data.usage_ledger
              .filter((l) => l.product_code === "RESUME_BUILDER")
              .map((l) => (
                <div key={l.id} className="flex justify-between border-b border-[var(--ui-border)] py-1.5">
                  <span className="text-[var(--ui-text)]">
                    {l.event_type} · {l.metric} ({l.quantity})
                  </span>
                  <span className="text-[var(--ui-text-subtle)]">
                    {new Date(l.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
          </div>
        </Card>
      ) : null}

      {/* Tab 6: AI Interview Usage */}
      {tab === "interview" ? (
        <Card>
          <CardHeader
            title="AI Interview Coach Usage &amp; Minute Balance"
            actions={
              <div className="flex gap-1.5">
                {[15, 30, 60].map((m) => (
                  <Button key={m} size="sm" variant="secondary" onClick={() => void quickGrantMinutes(m)}>
                    +{m}m
                  </Button>
                ))}
              </div>
            }
          />
          <div className="grid gap-3 sm:grid-cols-3 text-xs mb-4">
            <div className="rounded border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Remaining Minutes</p>
              <p className="mt-1 text-lg font-semibold text-[var(--ui-text)]">
                {ic.minutes_remaining === null ? "Unlimited" : `${ic.minutes_remaining} min`}
              </p>
            </div>
            <div className="rounded border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Consumed This Period</p>
              <p className="mt-1 text-lg font-semibold text-[var(--ui-text)]">{ic.minutes_used} min</p>
            </div>
            <div className="rounded border border-[var(--ui-border)] p-3">
              <p className="text-[var(--ui-text-muted)]">Completed Sessions</p>
              <p className="mt-1 text-lg font-semibold text-[var(--ui-text)]">{data.counts.interviews}</p>
            </div>
          </div>
          <div className="space-y-1.5 text-xs">
            {data.usage_ledger
              .filter((l) => l.product_code === "INTERVIEW_COACH")
              .map((l) => (
                <div key={l.id} className="flex justify-between border-b border-[var(--ui-border)] py-1.5">
                  <span className="text-[var(--ui-text)]">
                    {l.event_type} · {l.metric} ({l.quantity})
                  </span>
                  <span className="text-[var(--ui-text-subtle)]">
                    {new Date(l.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
          </div>
        </Card>
      ) : null}

      {/* Tab 7: Coupons */}
      {tab === "coupons" ? (
        <Card>
          <CardHeader title="Coupon Redemptions" />
          {data.coupons.length === 0 ? (
            <EmptyState title="No coupons redeemed" description="Applied promo codes show here." />
          ) : (
            <div className="divide-y divide-[var(--ui-border)] text-xs">
              {data.coupons.map((cp) => (
                <div key={cp.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-mono font-semibold text-[var(--ui-brand)]">{cp.code}</span>
                    <span className="ml-2 text-[var(--ui-text-muted)]">Order {cp.order_ref}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-medium text-amber-500">-{inr(cp.discount_inr)}</span>
                    <p className="text-[10px] text-[var(--ui-text-subtle)]">
                      {new Date(cp.redeemed_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {/* Tab 8: Credits & Entitlements */}
      {tab === "entitlements" ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="Grant Extra Credits / Minutes" />
              <form onSubmit={submitCustomGrant} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={grantForm.product_code}
                    onChange={(e) => {
                      const pc = e.target.value;
                      setGrantForm({
                        ...grantForm,
                        product_code: pc,
                        metric: pc === "INTERVIEW_COACH" ? "interview_minute" : "resume_generated",
                      });
                    }}
                    className="h-10 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
                  >
                    <option value="INTERVIEW_COACH">AI Interview Coach</option>
                    <option value="RESUME_BUILDER">AI Resume Builder</option>
                  </select>
                  <select
                    value={grantForm.metric}
                    onChange={(e) => setGrantForm({ ...grantForm, metric: e.target.value })}
                    className="h-10 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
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
                  <Input
                    type="number"
                    min={1}
                    value={grantForm.quantity}
                    onChange={(e) =>
                      setGrantForm({ ...grantForm, quantity: Number(e.target.value) })
                    }
                    placeholder="Quantity"
                  />
                  <Input
                    type="number"
                    min={1}
                    value={grantForm.expires_days}
                    onChange={(e) => setGrantForm({ ...grantForm, expires_days: e.target.value })}
                    placeholder="Expiry days (blank = no expiry)"
                  />
                </div>
                <Input
                  value={grantForm.reason}
                  onChange={(e) => setGrantForm({ ...grantForm, reason: e.target.value })}
                  placeholder="Grant reason (audit trail)"
                  required
                />
                <Button type="submit" size="sm">
                  <Gift size={14} /> Grant Entitlement
                </Button>
              </form>
            </Card>

            <Card>
              <CardHeader title="Grant Manual Trial or 30d Subscription Plan" />
              <form onSubmit={submitManualTrial} className="space-y-3 mb-4 pb-4 border-b border-[var(--ui-border)]">
                <div className="grid gap-3 sm:grid-cols-3">
                  <select
                    value={trialForm.product_code}
                    onChange={(e) => setTrialForm({ ...trialForm, product_code: e.target.value })}
                    className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                  >
                    <option value="INTERVIEW_COACH">Interview Coach</option>
                    <option value="RESUME_BUILDER">Resume Builder</option>
                  </select>
                  <Input
                    type="number"
                    min={1}
                    value={trialForm.duration_days}
                    onChange={(e) =>
                      setTrialForm({ ...trialForm, duration_days: Number(e.target.value) })
                    }
                    placeholder="Trial Days"
                  />
                  <Input
                    type="number"
                    min={1}
                    value={
                      trialForm.product_code === "INTERVIEW_COACH"
                        ? trialForm.minutes
                        : trialForm.resumes
                    }
                    onChange={(e) =>
                      setTrialForm(
                        trialForm.product_code === "INTERVIEW_COACH"
                          ? { ...trialForm, minutes: Number(e.target.value) }
                          : { ...trialForm, resumes: Number(e.target.value) },
                      )
                    }
                    placeholder={
                      trialForm.product_code === "INTERVIEW_COACH" ? "Minutes" : "Resumes"
                    }
                  />
                </div>
                <Button type="submit" size="sm" variant="secondary">
                  Activate Manual Trial
                </Button>
              </form>

              <div className="flex gap-2">
                <select
                  value={grantPlanId}
                  onChange={(e) => setGrantPlanId(e.target.value)}
                  className="h-9 flex-1 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-2 text-xs text-[var(--ui-text)]"
                >
                  <option value="">Grant 30-day AI subscription plan…</option>
                  {(plans.data?.items ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <Button size="sm" onClick={() => void grantSubscriptionPlan()} disabled={!grantPlanId}>
                  Grant Plan
                </Button>
              </div>
            </Card>
          </div>

          <Card>
            <CardHeader title="Student Entitlement Grants Ledger" />
            {data.entitlement_grants.length === 0 ? (
              <EmptyState title="No manual grants" description="Admin grants show here with remaining balance & revocation controls." />
            ) : (
              <div className="divide-y divide-[var(--ui-border)] text-xs">
                {data.entitlement_grants.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium text-[var(--ui-text)]">
                        {g.product_code} · {g.metric} (+{g.quantity}, {g.remaining} remaining)
                      </p>
                      <p className="text-[11px] text-[var(--ui-text-muted)]">
                        {g.reason} ·{" "}
                        {g.expires_at
                          ? `Exp ${new Date(g.expires_at).toLocaleDateString("en-IN")}`
                          : "No expiry"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {g.revoked_at ? (
                        <Badge tone="danger">Revoked</Badge>
                      ) : (
                        <>
                          <Badge tone="success">Active</Badge>
                          {g.revocable ? (
                            <Button size="sm" variant="ghost" onClick={() => void revokeGrant(g.id)}>
                              Revoke
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {/* Tab: Certificates (Upload PDF per Student — students only) */}
      {tab === "certificates" && u.role === "USER" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="Upload Certificate PDF for Student"
              description="Attach a verified PDF certificate for this student. It appears immediately under Certificates in their student portal."
              actions={
                <Button size="sm" variant="secondary" onClick={() => void loadStudentCertificates()}>
                  Refresh list
                </Button>
              }
            />
            <form onSubmit={uploadCertificatePdf} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={certCourseId}
                  onChange={(e) => setCertCourseId(e.target.value)}
                  className="h-9 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border-strong)] bg-[var(--ui-surface)] px-3 text-xs text-[var(--ui-text)]"
                  required
                >
                  <option value="">Select course…</option>
                  {(courses.data?.items ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <Input
                  placeholder="Notes / Grade (optional, e.g. Completed with Distinction)"
                  value={certNotes}
                  onChange={(e) => setCertNotes(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={(e) => setCertFile(e.target.files?.[0] ?? null)}
                  className="text-xs text-[var(--ui-text-muted)] file:mr-3 file:rounded-[var(--ui-radius-sm)] file:border file:border-[var(--ui-border-strong)] file:bg-[var(--ui-surface-muted)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--ui-text)]"
                  required
                />
                <Button type="submit" size="sm" loading={certBusy}>
                  <Upload size={14} /> Upload Certificate PDF
                </Button>
              </div>
            </form>
          </Card>

          <Card>
            <CardHeader
              title="Issued Certificates"
              actions={
                studentCerts === null ? (
                  <Button size="sm" variant="secondary" onClick={() => void loadStudentCertificates()}>
                    Load Certificates
                  </Button>
                ) : null
              }
            />
            {studentCerts === null ? (
              <p className="text-xs text-[var(--ui-text-muted)]">
                Click &ldquo;Load Certificates&rdquo; or upload a certificate above to view issued certificates.
              </p>
            ) : studentCerts.length === 0 ? (
              <EmptyState
                icon={<Award size={20} />}
                title="No certificates issued yet"
                description="Upload a PDF certificate above to issue it to this student."
              />
            ) : (
              <div className="divide-y divide-[var(--ui-border)] text-xs">
                {studentCerts.map((cert) => (
                  <div key={cert.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--ui-text)]">
                          {cert.course_title}
                        </span>
                        <Badge tone="success">{cert.certificate_code}</Badge>
                      </div>
                      {cert.notes ? (
                        <p className="mt-0.5 text-[var(--ui-text-muted)]">{cert.notes}</p>
                      ) : null}
                      <p className="mt-0.5 text-[11px] text-[var(--ui-text-subtle)]">
                        Issued {new Date(cert.issued_at).toLocaleDateString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {cert.has_file || cert.download_url ? (
                        <>
                          <a
                            href={`${cert.download_url}?inline=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-[var(--ui-border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)]"
                          >
                            <ExternalLink size={12} /> View PDF
                          </a>
                          <a
                            href={cert.download_url || "#"}
                            download
                            className="inline-flex items-center gap-1 rounded border border-[var(--ui-border-strong)] px-2.5 py-1 text-xs font-medium text-[var(--ui-brand)] hover:bg-[var(--ui-surface-muted)]"
                          >
                            <Download size={12} /> Download
                          </a>
                        </>
                      ) : null}
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void deleteStudentCertificate(cert.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {/* Tab 9: Chat Memberships */}
      {tab === "chats" ? (
        <Card>
          <CardHeader
            title="Authorized Course &amp; Batch Group Chats"
            actions={
              <Link
                href="/admin/chat"
                className="text-xs font-medium text-[var(--ui-brand)] hover:underline"
              >
                Open Group Chat Center →
              </Link>
            }
          />
          {data.chat_memberships.length === 0 ? (
            <EmptyState title="No chat groups" description="Active course enrollments grant access to corresponding batch chat rooms." />
          ) : (
            <div className="divide-y divide-[var(--ui-border)] text-xs">
              {data.chat_memberships.map((room) => (
                <div key={room.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-[var(--ui-text)] flex items-center gap-1.5">
                      <MessageSquare size={13} className="text-[var(--ui-brand)]" /> {room.title}
                    </p>
                    <p className="text-[11px] text-[var(--ui-text-muted)]">
                      {room.batch_name ?? "Course-wide room"} · Last read msg #{room.last_read_message_id}
                    </p>
                  </div>
                  <Badge tone={room.is_locked ? "warning" : "success"}>
                    {room.is_locked ? "Locked" : "Open"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {/* Tab 10: Activity History */}
      {tab === "activity" ? (
        <Card>
          <CardHeader title="Audit &amp; Usage Activity History" />
          <div className="grid gap-4 lg:grid-cols-2 text-xs">
            <div>
              <p className="mb-2 font-semibold text-[var(--ui-text)] flex items-center gap-1.5">
                <Activity size={13} /> Admin Actions targeting Student
              </p>
              {data.activity_history.length === 0 ? (
                <p className="text-[var(--ui-text-subtle)]">No recorded admin audit actions.</p>
              ) : (
                <div className="divide-y divide-[var(--ui-border)]">
                  {data.activity_history.map((a) => (
                    <div key={a.id} className="py-2 flex justify-between gap-2">
                      <Badge tone="neutral">{a.action}</Badge>
                      <span className="text-[var(--ui-text-subtle)]">
                        {new Date(a.created_at).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="mb-2 font-semibold text-[var(--ui-text)] flex items-center gap-1.5">
                <Tag size={13} /> Recent Metering &amp; Credit Ledger
              </p>
              {data.usage_ledger.length === 0 ? (
                <p className="text-[var(--ui-text-subtle)]">No metering ledger entries yet.</p>
              ) : (
                <div className="divide-y divide-[var(--ui-border)]">
                  {data.usage_ledger.slice(0, 25).map((u) => (
                    <div key={u.id} className="py-2 flex justify-between gap-2">
                      <span className="text-[var(--ui-text)]">
                        {u.product_code} · {u.event_type} ({u.quantity})
                      </span>
                      <span className="text-[var(--ui-text-subtle)]">
                        {new Date(u.created_at).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}

const ME_SUBROUTES = new Set([
  "usage",
  "entitlements",
  "subscription",
  "trial",
  "enrollments",
  "classes",
  "courses",
]);
const TOP_LEVEL_USER_ROUTES = new Set([
  "resumes",
  "interviews",
  "me",
  "chat",
  "lms",
  "orders",
  "payments",
]);
const SAFE_SEGMENT = /^[a-zA-Z0-9._-]+$/;

export function sanitizeHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function resolveUserProxyTarget(
  backendUrl: string,
  segments: string[],
  search: string,
): string | null {
  if (!segments.length) return null;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || !SAFE_SEGMENT.test(seg)) {
      return null;
    }
  }
  const base = backendUrl.replace(/\/+$/, "");
  const head = segments[0];

  // Course file downloads live on public/entitled `/api/v1/courses/{slug}/materials/{id}`.
  if (head === "courses" && segments[2] === "materials" && segments.length === 4) {
    return `${base}/api/v1/${segments.join("/")}${search}`;
  }
  if (TOP_LEVEL_USER_ROUTES.has(head)) {
    return `${base}/api/v1/${segments.join("/")}${search}`;
  }
  if (ME_SUBROUTES.has(head)) {
    return `${base}/api/v1/me/${segments.join("/")}${search}`;
  }
  return null;
}

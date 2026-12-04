import "server-only";

/**
 * Tiny fixed-window limiter for the few public endpoints that cost money or
 * can be abused (chatbot, reviews, OTP send/verify).
 *
 * Scope: per-process, in memory. Correct for a single Next.js process on the
 * VPS, which is how this app is deployed. If the site is ever scaled to
 * multiple instances, move this to the database-backed `auth_throttle` table
 * that the FastAPI service already uses.
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const MAX_KEYS = 5000;

export function clientIp(request: Request): string {
  // SEC-17: only trust forwarding headers when the app actually sits behind a
  // trusted reverse proxy (Nginx on the VPS). Without TRUST_PROXY=1 any client
  // could spoof `x-forwarded-for` and dodge the limiter by rotating a header.
  if (process.env.TRUST_PROXY === "1") {
    const forwarded = request.headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",")[0].trim();
    const real = request.headers.get("x-real-ip");
    if (real) return real.trim();
  }
  return "direct";
}

/**
 * NOTE on durability: this limiter is per-process memory. It survives requests
 * but NOT a restart, and two Next.js instances would each keep their own
 * counter. That is acceptable for the single-process deployment on the VPS and
 * is documented as such. The money-spending AI endpoints on FastAPI use the
 * database-backed `auth_throttle` table instead, which does survive restarts.
 */

/** Returns true when the caller is still inside its allowance. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size > MAX_KEYS) buckets.clear();
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

export function tooMany(): Response {
  return new Response(
    JSON.stringify({
      success: false,
      message: "Too many requests. Please wait a moment and try again.",
    }),
    { status: 429, headers: { "Content-Type": "application/json" } }
  );
}

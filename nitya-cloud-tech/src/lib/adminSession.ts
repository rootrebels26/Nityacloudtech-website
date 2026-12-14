import "server-only";

import crypto from "node:crypto";
import { cookies } from "next/headers";

/**
 * Admin session handling.
 *
 * The FastAPI access token is stored in an httpOnly, signed cookie. The browser
 * never sees the token, and every admin request is re-validated by FastAPI —
 * the cookie only proves "this request came from a session we created".
 */
export const ADMIN_COOKIE = "nct_admin";
export const USER_COOKIE = "nct_user";
const MAX_AGE_SECONDS = 60 * 30; // 30 minutes, refreshed on each page load

function secret(): string {
  const value = process.env.ADMIN_SESSION_SECRET || process.env.JWT_SECRET_KEY;
  if (!value || value.length < 24) {
    throw new Error(
      "ADMIN_SESSION_SECRET (or JWT_SECRET_KEY) must be set to a long random value.",
    );
  }
  return value;
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

export type AdminSession = {
  token: string;
  email: string;
  role: string;
  expiresAt: number;
};

export function encodeSession(session: AdminSession): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeSession(raw: string | undefined): AdminSession | null {
  if (!raw) return null;
  const [payload, signature] = raw.split(".");
  if (!payload || !signature) return null;

  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString()) as AdminSession;
    if (!session?.token || !session.expiresAt || session.expiresAt < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export function buildSession(token: string, email: string, role: string): AdminSession {
  return { token, email, role, expiresAt: Date.now() + MAX_AGE_SECONDS * 1000 };
}

export function sessionCookieOptions(request?: Request) {
  // Only mark the cookie `Secure` when the request actually arrived over HTTPS
  // (directly or via a proxy's x-forwarded-proto). Marking it Secure on a plain
  // HTTP origin — e.g. the LAN URL in `next start` or a local deployment —
  // makes browsers silently drop the cookie, which logs staff out of the admin
  // console and breaks instructor/admin actions such as creating a course.
  let isHttps = false;
  if (request) {
    const forwarded = (request.headers.get("x-forwarded-proto") || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (forwarded === "https") {
      isHttps = true;
    } else if (!forwarded) {
      try {
        isHttps = new URL(request.url).protocol === "https:";
      } catch {
        isHttps = false;
      }
    }
  }
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax" as const,
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  };
}

/** Read + verify the current admin session (server components and routes). */
export async function currentAdmin(): Promise<AdminSession | null> {
  const store = await cookies();
  return decodeSession(store.get(ADMIN_COOKIE)?.value);
}

/** Read + verify the current student session (the /dashboard area). */
export async function currentUser(): Promise<AdminSession | null> {
  const store = await cookies();
  return decodeSession(store.get(USER_COOKIE)?.value);
}

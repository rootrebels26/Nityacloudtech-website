import { NextResponse } from "next/server";

/**
 * SEC-05 — RETIRED.
 *
 * This route compared a plaintext ADMIN_PASSWORD and issued a forgeable
 * `nitya_admin_auth=true` cookie. Admin authentication now lives in
 * `/api/admin/session` (HMAC-signed, expiring, verified against the FastAPI JWT).
 *
 * The handler is kept so any stale client gets an explicit, non-exploitable
 * answer instead of a 404.
 */
export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message: "This sign-in method has been retired. Use /admin/login.",
    },
    { status: 410 }
  );
}

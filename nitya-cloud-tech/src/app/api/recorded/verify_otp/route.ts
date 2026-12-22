import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

function hashOtp(otp: string) {
  // SEC-08: keyed HMAC, not a bare digest. A leaked table row is useless
  // without the server secret, which never leaves the process.
  const secret = process.env.OTP_SECRET || process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 24) {
    throw new Error("OTP_SECRET (or ADMIN_SESSION_SECRET) must be set");
  }
  return crypto.createHmac("sha256", secret).update(otp).digest("hex");
}

export async function POST(req: Request) {
  try {
    // SEC-08: brute-force protection (10 attempts per 10 minutes per IP).
    if (!allow(`otp-verify:${clientIp(req)}`, 10, 10 * 60_000)) {
      return tooMany();
    }

    const body = await req.json();

    const email = String(body?.email || "").trim().toLowerCase();
    const courseSlug = String(body?.courseSlug || "").trim();
    const otp = String(body?.otp || "").trim();

    if (!email || !courseSlug || !otp) {
      return NextResponse.json(
        { success: false, message: "Email, course slug and OTP are required." },
        { status: 400 }
      );
    }

    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT id, expiresAt
       FROM recorded_access_otps
       WHERE email = ?
         AND courseSlug = ?
         AND otp = ?
         AND verified = 0
       ORDER BY id DESC
       LIMIT 1`,
      [email, courseSlug, hashOtp(otp)]
    );

    if (!rows.length) {
      return NextResponse.json(
        { success: false, message: "Invalid OTP." },
        { status: 401 }
      );
    }

    const otpRow = rows[0];
    const now = new Date();
    const expiry = new Date(otpRow.expiresAt);

    if (expiry < now) {
      return NextResponse.json(
        { success: false, message: "OTP has expired." },
        { status: 401 }
      );
    }

    const [updateResult] = await db.execute<import("mysql2").ResultSetHeader>(
      `UPDATE recorded_access_otps
       SET verified = 1
       WHERE id = ? AND verified = 0`,
      [otpRow.id]
    );

    if (!updateResult.affectedRows) {
      return NextResponse.json(
        { success: false, message: "OTP has already been used." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "OTP verified successfully.",
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Something went wrong while verifying OTP." },
      { status: 500 }
    );
  }
}
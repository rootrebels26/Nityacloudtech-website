import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";

import { db } from "@/lib/db";
import { createMailerTransport, defaultFromAddress, isSmtpConfigured } from "@/lib/mailer";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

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
    // SEC-08: resend throttling (3 per 10 minutes per IP).
    if (!allow(`otp-send:${clientIp(req)}`, 3, 10 * 60_000)) {
      return tooMany();
    }

    const body = await req.json();

    const email = String(body?.email || "").trim().toLowerCase();
    const courseSlug = String(body?.courseSlug || "").trim();

    if (!email || !courseSlug) {
      return NextResponse.json(
        { success: false, message: "Email and course slug are required." },
        { status: 400 }
      );
    }

    const [purchaseRows] = await db.execute<RowDataPacket[]>(
      `SELECT id, courseTitle
       FROM recorded_registration
       WHERE email = ?
         AND courseSlug = ?
         AND type = 'recorded'
         AND paymentStatus = 'paid'
       LIMIT 1`,
      [email, courseSlug]
    );

    if (!purchaseRows.length) {
      return NextResponse.json(
        {
          success: false,
          message: "No paid recorded course found for this email.",
        },
        { status: 403 }
      );
    }

    if (!isSmtpConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message: "Email service is not configured yet. Please contact support.",
        },
        { status: 503 }
      );
    }

    const otp = generateOtp();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min
    const transporter = createMailerTransport();

    await transporter.sendMail({
      from: defaultFromAddress(),
      to: email,
      subject: "Your OTP for Recorded Course Access",
      html: `
        <div style="font-family: Arial, sans-serif; padding: 24px; background: #0f172a; color: white;">
          <h2 style="margin-bottom: 12px;">Recorded Course Access OTP</h2>
          <p style="margin-bottom: 16px;">
            Use the OTP below to access your recorded course.
          </p>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 6px; margin: 20px 0; color: #60a5fa;">
            ${otp}
          </div>
          <p style="color: #cbd5e1;">
            This OTP is valid for 10 minutes.
          </p>
        </div>
      `,
    });

    // Only invalidate prior unused OTPs and persist the new OTP after SMTP delivery succeeds.
    await db.execute(
      `UPDATE recorded_access_otps SET verified = 1 WHERE email = ? AND courseSlug = ? AND verified = 0`,
      [email, courseSlug]
    );
    await db.execute(
      `INSERT INTO recorded_access_otps (email, courseSlug, otp, expiresAt)
       VALUES (?, ?, ?, ?)`,
      [email, courseSlug, hashOtp(otp), expiresAt]
    );

    return NextResponse.json({
      success: true,
      message: "OTP sent successfully.",
    });
  } catch (error) {
    console.error("SEND OTP ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Something went wrong while sending OTP." },
      { status: 500 }
    );
  }
}
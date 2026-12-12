import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

type GoogleTokenInfo = {
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  aud?: string;
};

async function verifyGoogleCredential(credential: string): Promise<{ email: string; name: string } | null> {
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
    { cache: "no-store" },
  );
  if (!res.ok) return null;

  const info = (await res.json()) as GoogleTokenInfo;
  const expectedClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (expectedClientId && info.aud !== expectedClientId) return null;

  const verified = info.email_verified === true || info.email_verified === "true";
  if (!info.email || !verified) return null;

  return { email: info.email, name: info.name || "" };
}

export async function POST(req: Request) {
  try {
    if (!allow(`contact:${clientIp(req)}`, 5, 10 * 60_000)) {
      return tooMany();
    }

    const { name, phone, subject, program, career, message, googleCredential } =
      (await req.json()) as {
        name?: string;
        email?: string;
        phone?: string;
        subject?: string;
        program?: string;
        career?: string;
        message?: string;
        googleCredential?: string;
      };

    if (!googleCredential || typeof googleCredential !== "string") {
      return NextResponse.json(
        { success: false, message: "Google authentication is required before sending." },
        { status: 401 },
      );
    }

    const googleUser = await verifyGoogleCredential(googleCredential);
    if (!googleUser) {
      return NextResponse.json(
        { success: false, message: "Google authentication failed or expired. Please sign in again." },
        { status: 401 },
      );
    }

    const finalName = (name || googleUser.name || "").trim();
    const verifiedEmail = googleUser.email.trim();

    if (!finalName || !verifiedEmail || !phone || !subject || !message) {
      return NextResponse.json(
        { success: false, message: "Required fields are missing" },
        { status: 400 },
      );
    }

    await db.execute(
      `
      INSERT INTO contact
      (name, email, phone, subject, program, career, message, status, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        finalName.slice(0, 120),
        verifiedEmail.slice(0, 255),
        phone.trim().slice(0, 30),
        subject.trim().slice(0, 200),
        program ? program.trim().slice(0, 120) : null,
        career ? career.trim().slice(0, 120) : null,
        message.trim().slice(0, 3000),
        "New",
        "Website Contact Form (Google Verified)",
      ],
    );

    return NextResponse.json({
      success: true,
      message: "Inquiry submitted successfully",
    });
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to submit inquiry" },
      { status: 500 },
    );
  }
}

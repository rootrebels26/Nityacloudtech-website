import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

const BACKEND_URL =
  process.env.BACKEND_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    if (!allow(`contact:${clientIp(req)}`, 8, 10 * 60_000)) {
      return tooMany();
    }

    const { name, email, phone, subject, program, career, message } =
      (await req.json()) as {
        name?: string;
        email?: string;
        phone?: string;
        subject?: string;
        program?: string;
        career?: string;
        message?: string;
      };

    const cleanName = (name || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPhone = (phone || "").trim();
    const cleanSubject = (subject || "").trim();
    const cleanMessage = (message || "").trim();

    if (
      !cleanName ||
      !cleanEmail ||
      !EMAIL_RE.test(cleanEmail) ||
      !cleanPhone ||
      !cleanSubject ||
      !cleanMessage
    ) {
      return NextResponse.json(
        { success: false, message: "Please fill in all required fields with a valid email." },
        { status: 400 },
      );
    }

    // Best-effort DB log if MySQL pool is configured
    try {
      await db.execute(
        `
        INSERT INTO contact
        (name, email, phone, subject, program, career, message, status, source)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          cleanName.slice(0, 120),
          cleanEmail.slice(0, 255),
          cleanPhone.slice(0, 30),
          cleanSubject.slice(0, 200),
          program ? program.trim().slice(0, 120) : null,
          career ? career.trim().slice(0, 120) : null,
          cleanMessage.slice(0, 3000),
          "New",
          "Website Contact Form",
        ],
      );
    } catch (dbErr) {
      console.warn("Contact DB insert skipped:", dbErr);
    }

    const topicParts = [career?.trim(), program && program !== "none" ? program.trim() : ""]
      .filter(Boolean)
      .join(" · ");

    const mailRes = await fetch(`${BACKEND_URL}/api/v1/public/chatbot/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cleanName.slice(0, 120),
        email: cleanEmail.slice(0, 255),
        phone: cleanPhone.slice(0, 40),
        subject: `Website Inquiry: ${cleanSubject.slice(0, 160)}`,
        interest: topicParts || "Website Contact / Callback",
        query: cleanMessage.slice(0, 2000),
      }),
    });

    if (!mailRes.ok) {
      const errData = await mailRes.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: false,
          message: errData.detail || errData.message || "Failed to send inquiry",
        },
        { status: mailRes.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Your inquiry has been submitted. Our team will contact you soon.",
    });
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to submit inquiry" },
      { status: 500 },
    );
  }
}

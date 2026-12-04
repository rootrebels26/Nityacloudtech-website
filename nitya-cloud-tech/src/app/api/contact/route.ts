import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

export async function POST(req: Request) {
  try {
    if (!allow(`contact:${clientIp(req)}`, 5, 10 * 60_000)) {
      return tooMany();
    }

    const { name, email, phone, subject, program, career, message } = (await req.json()) as {
      name?: string;
      email?: string;
      phone?: string;
      subject?: string;
      program?: string;
      career?: string;
      message?: string;
    };

    if (!name || !email || !phone || !subject || !message) {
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
        name.trim().slice(0, 120),
        email.trim().slice(0, 255),
        phone.trim().slice(0, 30),
        subject.trim().slice(0, 200),
        program ? program.trim().slice(0, 120) : null,
        career ? career.trim().slice(0, 120) : null,
        message.trim().slice(0, 3000),
        "New",
        "Website Contact Form",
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

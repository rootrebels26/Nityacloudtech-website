import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const interest = typeof body?.interest === "string" ? body.interest.trim() : "General";
    const message = typeof body?.message === "string" ? body.message.trim() : "";

    if (!name || !phone) {
      return NextResponse.json(
        { success: false, message: "Name and phone are required." },
        { status: 400 },
      );
    }

    await db.execute(
      `INSERT INTO chatbot_leads (name, phone, interest, message, status, source)
       VALUES (?, ?, ?, ?, 'New', 'chatbot')`,
      [name, phone, interest, message],
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Failed to save chatbot lead:", err);
    return NextResponse.json(
      { success: false, message: "Failed to submit enquiry." },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const interest = typeof body?.interest === "string" ? body.interest.trim() : "Contact Us";
    const query = typeof body?.query === "string" ? body.query.trim() : (typeof body?.message === "string" ? body.message.trim() : "");

    if (!name || !email) {
      return NextResponse.json(
        { success: false, message: "Name and email are required." },
        { status: 400 },
      );
    }

    const upstream = await fetch(`${BACKEND_URL}/api/v1/public/chatbot/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, interest, query }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    const data = await upstream.json().catch(() => ({}));
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    console.error("Failed to forward chatbot contact:", err);
    return NextResponse.json(
      { success: false, message: "Failed to submit query." },
      { status: 500 },
    );
  }
}

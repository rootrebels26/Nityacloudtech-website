import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { name, email, phone, workshop, amount } = await req.json();

    if (!name || !email || !phone || !workshop || !amount) {
      return NextResponse.json(
        { success: false, message: "All fields required" },
        { status: 400 }
      );
    }

    await db.execute(
      `INSERT INTO workshop_registrations (name, email, phone, workshop, amount)
       VALUES (?, ?, ?, ?, ?)`,
      [name, email, phone, workshop, amount]
    );

    return NextResponse.json({ success: true });

  } catch (error: unknown) {
    console.error("DB Error:", error);

    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to register" },
      { status: 500 }
    );
  }
}
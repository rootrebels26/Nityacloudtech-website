import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const email = String(body?.email || "").trim().toLowerCase();
    const courseSlug = String(body?.courseSlug || "").trim();

    if (!email || !courseSlug) {
      return NextResponse.json(
        {
          success: false,
          hasAccess: false,
          message: "Email and course slug are required.",
        },
        { status: 400 }
      );
    }

    const [rows] = await db.execute<RowDataPacket[]>(
      `SELECT id
       FROM recorded_registration
       WHERE email = ?
         AND courseSlug = ?
         AND type = 'recorded'
         AND paymentStatus = 'paid'
       LIMIT 1`,
      [email, courseSlug]
    );

    if (!rows.length) {
      return NextResponse.json(
        {
          success: false,
          hasAccess: false,
          message: "No paid recorded course was found for this email on this course.",
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      hasAccess: true,
      message: "Access granted.",
    });
  } catch (error) {
    console.error("CHECK ACCESS ERROR:", error);
    return NextResponse.json(
      {
        success: false,
        hasAccess: false,
        message: "Something went wrong while checking access.",
      },
      { status: 500 }
    );
  }
}
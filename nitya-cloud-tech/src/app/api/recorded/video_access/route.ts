import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { allow, clientIp, tooMany } from "@/lib/rateLimit";

export async function POST(req: Request) {
  try {
    if (!allow(`video-access:${clientIp(req)}`, 30, 60_000)) {
      return tooMany();
    }
    const body = await req.json();

    const email = String(body?.email || "").trim().toLowerCase();
    const courseSlug = String(body?.courseSlug || "").trim();
    const videoId = String(body?.videoId || "").trim();

    if (!email || !courseSlug || !videoId) {
      return NextResponse.json(
        {
          success: false,
          message: "Email, course slug and videoId are required.",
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
          message: "Access denied for this recorded course.",
        },
        { status: 403 }
      );
    }

    const apiSecret = process.env.VDOCIPHER_API_SECRET;

    if (!apiSecret) {
      return NextResponse.json(
        {
          success: false,
          message: "VdoCipher API secret is missing.",
        },
        { status: 500 }
      );
    }

    const vdoRes = await fetch(
      `https://dev.vdocipher.com/api/videos/${videoId}/otp`,
      {
        method: "POST",
        headers: {
          Authorization: `Apisecret ${apiSecret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ttl: 300,
        }),
        cache: "no-store",
      }
    );

    const vdoData = await vdoRes.json();

    if (!vdoRes.ok) {
      console.error("VdoCipher OTP error:", vdoData);

      return NextResponse.json(
        {
          success: false,
          message: "Failed to generate secure video access.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      otp: vdoData.otp,
      playbackInfo: vdoData.playbackInfo,
    });
  } catch (error) {
    console.error("VIDEO ACCESS ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong.",
      },
      { status: 500 }
    );
  }
}
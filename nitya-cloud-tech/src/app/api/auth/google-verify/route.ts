import { NextResponse } from "next/server";

type GoogleTokenInfo = {
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  aud?: string;
  exp?: string;
};

export async function POST(req: Request) {
  try {
    const { credential } = (await req.json()) as { credential?: string };
    if (!credential || typeof credential !== "string") {
      return NextResponse.json(
        { success: false, message: "Missing Google credential token." },
        { status: 400 },
      );
    }

    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { cache: "no-store" },
    );
    if (!res.ok) {
      return NextResponse.json(
        { success: false, message: "Invalid or expired Google session." },
        { status: 401 },
      );
    }

    const info = (await res.json()) as GoogleTokenInfo;
    const expectedClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    if (expectedClientId && info.aud !== expectedClientId) {
      return NextResponse.json(
        { success: false, message: "Google client ID mismatch." },
        { status: 401 },
      );
    }

    const verified =
      info.email_verified === true || info.email_verified === "true";
    if (!info.email || !verified) {
      return NextResponse.json(
        { success: false, message: "Verified Google email is required." },
        { status: 401 },
      );
    }

    return NextResponse.json({
      success: true,
      email: info.email,
      name: info.name || "",
    });
  } catch (error) {
    console.error("Google verify error:", error);
    return NextResponse.json(
      { success: false, message: "Could not verify Google authentication." },
      { status: 500 },
    );
  }
}

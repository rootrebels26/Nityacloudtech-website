import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  try {
    const { code, workshopSlug } = await req.json();

    // validation
    if (!code || !workshopSlug) {
      return NextResponse.json({
        valid: false,
        message: "Missing coupon or workshop",
      });
    }

    // DB query
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM coupons WHERE code=? AND workshop_slug=? AND is_active=1",
      [code, workshopSlug]
    );

    // not found
    if (rows.length === 0) {
      return NextResponse.json({
        valid: false,
        message: "Invalid coupon",
      });
    }

    const coupon = rows[0];

    // expiry check
    if (
      coupon.expiry_date &&
      new Date(coupon.expiry_date) < new Date()
    ) {
      return NextResponse.json({
        valid: false,
        message: "Coupon expired",
      });
    }

    // success
    return NextResponse.json({
      valid: true,
      message: "Coupon applied successfully",
    });

  } catch (error) {
    console.error("Coupon API Error:", error);
    return NextResponse.json({
      valid: false,
      message: "Server error",
    });
  }
}
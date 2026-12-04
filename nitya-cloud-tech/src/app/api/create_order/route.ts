import Razorpay from "razorpay";

import { priceWithCoupon } from "@/lib/courseCatalog";

/**
 * Order creation.
 *
 * SECURITY: the amount is computed on the server from the course catalogue and
 * the server-side coupon table. A value supplied by the browser is never used,
 * which closes the "pay ₹1 for a ₹20,000 course" hole.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const courseSlug = String(body.courseSlug || body.slug || "").trim();
    const courseType = body.courseType ? String(body.courseType) : undefined;
    const couponCode = body.couponCode ? String(body.couponCode) : undefined;

    if (!courseSlug) {
      return Response.json(
        { error: { message: "courseSlug is required" } },
        { status: 400 }
      );
    }

    const priced = priceWithCoupon(courseSlug, courseType, couponCode);
    if (!priced) {
      return Response.json(
        { error: { message: "Unknown course" } },
        { status: 404 }
      );
    }

    if (priced.price < 1) {
      return Response.json(
        { error: { message: "This course is free; no payment is required." } },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const order = await razorpay.orders.create({
      amount: Math.round(priced.price * 100), // ₹ → paisa
      currency: "INR",
      receipt: `nct_${Date.now()}`,
      notes: { courseSlug, courseType: courseType || "", coupon: priced.couponApplied || "" },
    });

    return Response.json({
      ...order,
      server_price: priced.price,
      coupon_applied: priced.couponApplied,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "unknown";
    console.error("Razorpay order error:", message);
    return Response.json(
      { error: { message: "Could not create the payment order." } },
      { status: 500 }
    );
  }
}

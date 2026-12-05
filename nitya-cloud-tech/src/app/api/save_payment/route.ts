import crypto from "node:crypto";
import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { generateEnrollmentPDF } from "@/lib/generateEnrollmentPDF";
import { findCourse } from "@/lib/courseCatalog";
import { createMailerTransport, defaultFromAddress, isSmtpConfigured } from "@/lib/mailer";

/**
 * Fulfilment endpoint.
 *
 * SECURITY: access is granted only after the Razorpay signature is verified
 * against RAZORPAY_KEY_SECRET on the server. The course title, price and the
 * WhatsApp/Zoom links are resolved from the server-side catalogue — never from
 * the request body — and a payment id can only be fulfilled once.
 */
function verifySignature(orderId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  try {
    const data = await req.json();

    const {
      name,
      email,
      phone,
      college,
      courseSlug,
      type,
      paymentId,
      orderId,
      razorpaySignature,
    } = data;

    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedType = String(type || "").trim().toLowerCase();
    const slug = String(courseSlug || "").trim();

    if (
      !name ||
      !normalizedEmail ||
      !phone ||
      !slug ||
      !paymentId ||
      !orderId ||
      !normalizedType
    ) {
      return NextResponse.json(
        { success: false, message: "Missing required fields" },
        { status: 400 }
      );
    }

    const course = findCourse(slug, normalizedType);
    if (!course) {
      return NextResponse.json(
        { success: false, message: "Unknown course" },
        { status: 404 }
      );
    }

    // Paid courses require a valid Razorpay signature. A free course (price 0)
    // has no payment to verify, so it is granted only for workshops.
    const isFreeWorkshop = course.price === 0 && normalizedType === "workshop";
    if (!isFreeWorkshop) {
      if (!razorpaySignature) {
        return NextResponse.json(
          { success: false, message: "Payment could not be verified" },
          { status: 400 }
        );
      }
      if (!verifySignature(String(orderId), String(paymentId), String(razorpaySignature))) {
        return NextResponse.json(
          { success: false, message: "Payment could not be verified" },
          { status: 400 }
        );
      }
    }

    // Server-resolved values. Anything the client sent is ignored.
    const courseTitle = course.title;
    const whatsappLink = course.whatsappLink;
    const zoomMeetingLink = course.zoomMeetingLink;
    const amount = course.price;

    const [existing] = await db.execute<RowDataPacket[]>(
      `SELECT id FROM recorded_registration WHERE paymentId = ? LIMIT 1`,
      [paymentId]
    );
    if (existing.length > 0) {
      return NextResponse.json({
        success: true,
        message: "This payment was already recorded.",
        duplicate: true,
      });
    }


    // ✅ Save to DB (after verification, once per payment)
    await db.execute(
      `INSERT INTO recorded_registration
      (name, email, phone,college, courseSlug, courseTitle, paymentId, orderId, type, paymentStatus) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        normalizedEmail,
        phone,
        college,
        slug,
        courseTitle,
        paymentId,
        orderId,
        normalizedType,
        "paid",
      ]
    );

    // ✅ Email Setup (skip gracefully if SMTP credentials are not configured yet)
    if (!isSmtpConfigured()) {
      return NextResponse.json({
        success: true,
        message: "Enrollment saved successfully (email confirmation skipped: SMTP not configured).",
      });
    }

    const transporter = createMailerTransport();

    // ✅ Type Label
    const typeLabel =
      normalizedType === "live"
        ? "Live Program"
        : normalizedType === "workshop"
        ? "Workshop"
        : normalizedType === "recorded"
        ? "Recorded Course"
        : "Unknown";

    const safeWhatsappLink = whatsappLink || "#";
    const safeZoomMeetingLink = zoomMeetingLink || "";
    // const safeCouponCode = couponCode || "";
    // const safeCouponExpiry = couponExpiry || "";
const pdfBuffer = await generateEnrollmentPDF({
  name,
  email: normalizedEmail,
  phone,
  college,
  courseTitle,
  paymentId,
  orderId,
  type: typeLabel,
  amount,
});
    await transporter.sendMail({
      from: defaultFromAddress(),
      to: normalizedEmail,
      subject: `Enrollment Confirmed - ${courseTitle}`,
      html: `
<div style="margin:0; padding:0; background-color:#0b1120; font-family:Arial, Helvetica, sans-serif; color:#ffffff;">
  <div style="padding:40px 16px;">
    
    <div style="max-width:640px; margin:0 auto; background:linear-gradient(180deg, #111827 0%, #0f172a 100%); border:1px solid rgba(255,255,255,0.08); border-radius:20px; overflow:hidden; box-shadow:0 25px 80px rgba(0,0,0,0.45);">
      
      <!-- Header -->
      <div style="background:linear-gradient(135deg, #4f46e5 0%, #2563eb 55%, #06b6d4 100%); padding:32px 24px; text-align:center;">
        <img 
          src="https://nityacloudtech.com/images/nityacloudtech.webp" 
          alt="Nitya CloudTech" 
          style="height:52px; max-width:100%; margin-bottom:14px;"
        />
        
        <h2 style="margin:0; font-size:26px; line-height:1.2; color:#ffffff; font-weight:700; letter-spacing:0.4px;">
          Nitya CloudTech
        </h2>

        <p style="margin:8px 0 0; font-size:13px; color:rgba(255,255,255,0.92); letter-spacing:0.5px;">
          Dream • Achieve • Succeed
        </p>
      </div>

      <!-- Body -->
      <div style="padding:36px 28px;">

        <div style="text-align:center; margin-bottom:10px;">
          <span style="display:inline-block; background:rgba(99,102,241,0.15); color:#a5b4fc; font-size:12px; font-weight:700; letter-spacing:0.8px; text-transform:uppercase; padding:8px 14px; border-radius:999px; border:1px solid rgba(165,180,252,0.2);">
            Enrollment Confirmation
          </span>
        </div>

        <h1 style="margin:0 0 10px; text-align:center; font-size:30px; line-height:1.3; color:#ffffff; font-weight:700;">
          🎉 Your Enrollment is Confirmed
        </h1>

        <p style="margin:0 0 28px; text-align:center; color:#94a3b8; font-size:15px; line-height:1.6;">
          Welcome to your learning journey with Nitya CloudTech.
        </p>

        <p style="margin:0 0 14px; font-size:16px; color:#ffffff;">
          Hi <strong>${name}</strong>,
        </p>

        <p style="margin:0 0 24px; color:#d1d5db; font-size:15px; line-height:1.8;">
          Your enrollment for <strong style="color:#ffffff;">${courseTitle}</strong> has been successfully completed.
          You are now part of our premium learning community, and your access has been activated.
        </p>

        <!-- Enrollment Details -->
        <div style="background:#111827; border:1px solid rgba(255,255,255,0.08); border-radius:16px; padding:20px; margin-bottom:20px;">
          <h3 style="margin:0 0 16px; font-size:16px; color:#a5b4fc;">
            Enrollment Details
          </h3>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
            <tr>
              <td style="padding:8px 0; color:#9ca3af; font-size:14px;">Course</td>
              <td style="padding:8px 0; color:#ffffff; font-size:14px; font-weight:600; text-align:right;">${courseTitle}</td>
            </tr>
            <tr>
              <td style="padding:8px 0; color:#9ca3af; font-size:14px;">Type</td>
              <td style="padding:8px 0; color:#ffffff; font-size:14px; font-weight:600; text-align:right;">${typeLabel}</td>
            </tr>
            <tr>
              <td style="padding:8px 0; color:#9ca3af; font-size:14px;">Status</td>
              <td style="padding:8px 0; color:#22c55e; font-size:14px; font-weight:600; text-align:right;">Confirmed ✅</td>
            </tr>
            <tr>
              <td style="padding:8px 0; color:#9ca3af; font-size:14px;">Access</td>
              <td style="padding:8px 0; color:#ffffff; font-size:14px; font-weight:600; text-align:right;">Instant</td>
            </tr>
          </table>
        </div>

        ${
          safeZoomMeetingLink
            ? `
        <!-- Zoom Section -->
        <div style="background:linear-gradient(180deg, rgba(37,99,235,0.12), rgba(30,41,59,0.9)); border:1px solid rgba(59,130,246,0.25); border-radius:16px; padding:20px; margin-bottom:20px;">
          <h3 style="margin:0 0 10px; font-size:16px; color:#93c5fd;">
            Live Session / Zoom Meeting
          </h3>

          <p style="margin:0 0 12px; color:#cbd5e1; font-size:14px; line-height:1.7;">
            Use the meeting link below to join your session.
          </p>

          <p style="margin:0 0 14px; word-break:break-word;">
            <a href="${safeZoomMeetingLink}" style="color:#60a5fa; font-size:14px; text-decoration:none;">
              ${safeZoomMeetingLink}
            </a>
          </p>

          <div style="text-align:center; margin-top:10px;">
            <a href="${safeZoomMeetingLink}" 
               style="display:inline-block; background:#2563eb; color:#ffffff; text-decoration:none; padding:12px 22px; border-radius:10px; font-size:14px; font-weight:700;">
              Join Zoom Meeting
            </a>
          </div>
        </div>
        `
            : ""
        }

       
        ${
          whatsappLink
            ? `
        <!-- WhatsApp CTA -->
        <div style="text-align:center; margin:30px 0 20px;">
          <a href="${safeWhatsappLink}" 
             style="display:inline-block; background:linear-gradient(90deg, #4f46e5, #2563eb); color:#ffffff; text-decoration:none; padding:15px 28px; border-radius:12px; font-size:16px; font-weight:700; box-shadow:0 12px 30px rgba(59,130,246,0.35);">
            Join WhatsApp Group
          </a>
        </div>

        <p style="margin:0 0 24px; text-align:center; color:#94a3b8; font-size:13px; line-height:1.7;">
          Join the WhatsApp group to receive updates, announcements, materials, and reminders.
        </p>
        `
            : ""
        }

        <hr style="border:none; border-top:1px solid rgba(255,255,255,0.08); margin:28px 0;" />

        <p style="margin:0 0 8px; text-align:center; font-size:14px; color:#cbd5e1;">
          Need help? Our support team is here for you.
        </p>

        <p style="margin:0; text-align:center; font-size:13px; color:#94a3b8;">
          Contact us anytime for assistance regarding access, sessions, or enrollment support.
        </p>

        <div style="margin-top:28px; text-align:center;">
          <p style="margin:0; font-size:12px; color:#64748b; line-height:1.7;">
            © ${new Date().getFullYear()} Nitya CloudTech. All rights reserved.
          </p>
        </div>

      </div>
    </div>
  </div>
</div>
      `,
       attachments: [
    {
      filename: "Enrollment-Confirmation.pdf",
      content: pdfBuffer,
      contentType: "application/pdf",
    },
  ],
    });

    console.log("SAVE PAYMENT API HIT");

    return NextResponse.json({
      success: true,
      message: "Enrollment saved and email sent successfully",
    });
  } catch (error) {
    console.error("SAVE PAYMENT ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Something went wrong" },
      { status: 500 }
    );
  }
}
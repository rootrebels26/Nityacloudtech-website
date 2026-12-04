import { NextResponse } from "next/server";
import { generateEnrollmentPDF } from "@/lib/generateEnrollmentPDF";

/**
 * Development-only smoke test for the enrollment PDF renderer.
 * Disabled in production so the endpoint is not publicly reachable (SEC-11).
 */
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const pdf = await generateEnrollmentPDF({
    name: "Sejal Chaudhary",
    email: "sejal@example.com",
    phone: "+91 9876543210",
    college: "ABC Engineering College",
    courseTitle: "AWS & DevOps Bootcamp",
    paymentId: "pay_Q123456789",
    orderId: "order_Q123456789",
    type: "Live Program",
    amount: 999,
  });

  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="Enrollment.pdf"',
    },
  });
}
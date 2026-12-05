import {
  PDFDocument,
  StandardFonts,
  rgb,
} from "pdf-lib";

import fs from "fs";
import path from "path";

interface EnrollmentPDFData {
  name: string;
  email: string;
  phone: string;
  college: string;
  courseTitle: string;
  paymentId: string;
  orderId: string;
  type: string;
  amount: number;   // NEW
}

export async function generateEnrollmentPDF(
  data: EnrollmentPDFData
) {
  // Create PDF
  const pdfDoc = await PDFDocument.create();

  const page = pdfDoc.addPage([595, 842]); // A4

  const { width, height } = page.getSize();

  // Fonts
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  // Company Logo (pdf-lib supports PNG/JPG only; skip gracefully if .webp)
  let logo: Awaited<ReturnType<typeof pdfDoc.embedPng>> | undefined;
  try {
    const logoPath = path.join(process.cwd(), "public", "images", "nityacloudtech.webp");
    if (fs.existsSync(logoPath) && (logoPath.endsWith(".png") || logoPath.endsWith(".jpg") || logoPath.endsWith(".jpeg"))) {
      const logoBytes = fs.readFileSync(logoPath);
      logo = logoPath.endsWith(".png")
        ? await pdfDoc.embedPng(logoBytes)
        : await pdfDoc.embedJpg(logoBytes);
      page.drawImage(logo, {
        x: 60,
        y: height - 90,
        width: 55,
        height: 55,
      });
    }
  } catch {
    // Logo optional if format unsupported by pdf-lib
  }

  // Colors
  const BLUE = rgb(0.09, 0.29, 0.82);
  const LIGHT = rgb(0.96, 0.97, 0.99);
  const DARK = rgb(0.18, 0.18, 0.18);
  const GRAY = rgb(0.45, 0.45, 0.45);
  const GREEN = rgb(0.14, 0.63, 0.31);
  const BORDER = rgb(0.88, 0.88, 0.88);

  // White Background
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height,
    color: rgb(1, 1, 1),
  });

  //-------------------------------------------------------
  // HEADER
  //-------------------------------------------------------

  page.drawRectangle({
    x: 0,
    y: height - 105,
    width,
    height: 105,
    color: LIGHT,
  });

  if (logo) {
    page.drawImage(logo, {
      x: 40,
      y: height - 82,
      width: 65,
      height: 55,
    });
  }

  page.drawText("NITYA CLOUDTECH", {
    x: 110,
    y: height - 45,
    size: 13,
    font: bold,
    color: DARK,
  });

  page.drawText("Dream • Achieve • Succeed", {
    x: 110,
    y: height - 58,
    size: 6,
    font: regular,
    color: DARK,
  });

  // page.drawText("OFFICIAL ENROLLMENT RECEIPT", {
  //   x: 330,
  //   y: height - 90,
  //   size: 10,
  //   font: bold,
  //   color: rgb(1, 1, 1),
  // });

  //-------------------------------------------------------
  // RECEIPT INFO
  //-------------------------------------------------------

  const receiptNo = `NCT-${Date.now()}`;

  page.drawText(`Receipt No : ${receiptNo}`, {
    x: 40,
    y: height - 135,
    size: 11,
    font: bold,
    color: DARK,
  });

  page.drawText(
    `Date : ${new Date().toLocaleDateString("en-IN")}`,
    {
      x: 320,
      y: height - 135,
      size: 11,
      font: bold,
      color: DARK,
    }
  );

  //-------------------------------------------------------
  // PAID BADGE
  //-------------------------------------------------------

  page.drawRectangle({
  x: 455,
  y: height - 145,
  width: 90,
  height: 28,
  color: rgb(0.13, 0.72, 0.33),
});

page.drawText("PAID", {
  x: 480,
  y: height - 135,
  font: bold,
  size: 12,
  color: rgb(1, 1, 1),
});

  //-------------------------------------------------------
  // Helper Function
  //-------------------------------------------------------

  let currentY = height - 190;

  const drawSection = (title: string) => {
    page.drawRectangle({
      x: 35,
      y: currentY - 8,
      width: 525,
      height: 26,
      color: LIGHT,
      borderColor: BORDER,
      borderWidth: 1,
    });

    page.drawText(title, {
      x: 48,
      y: currentY,
      size: 12,
      font: bold,
      color: BLUE,
    });

    currentY -= 38;
  };

  const drawRow = (label: string, value: string) => {
    page.drawText(label, {
      x: 50,
      y: currentY,
      size: 11,
      font: bold,
      color: DARK,
    });

    page.drawText(value || "-", {
      x: 190,
      y: currentY,
      size: 11,
      font: regular,
      color: DARK,
    });

    currentY -= 24;
  };
    //-------------------------------------------------------
  // STUDENT INFORMATION
  //-------------------------------------------------------

  drawSection("TRAINEE INFORMATION");

  page.drawRectangle({
    x: 40,
    y: currentY - 105,
    width: 515,
    height: 115,
    borderColor: BORDER,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });

  currentY -= 22;

  drawRow("Full Name", data.name);
  drawRow("Email Address", data.email);
  drawRow("Contact Number", data.phone);

  currentY -= 12;

  //-------------------------------------------------------
  // COURSE DETAILS
  //-------------------------------------------------------

  drawSection("COURSE DETAILS");

  page.drawRectangle({
    x: 40,
    y: currentY - 80,
    width: 515,
    height: 90,
    borderColor: BORDER,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });

  currentY -= 22;

  drawRow("Course Name", data.courseTitle);
  drawRow("Program Type", data.type);

  currentY -= 12;

    //-------------------------------------------------------
  // PAYMENT DETAILS
  //-------------------------------------------------------

  drawSection("PAYMENT DETAILS");

  page.drawRectangle({
    x: 40,
    y: currentY - 155,
    width: 515,
    height: 165,
    borderColor: BORDER,
    borderWidth: 1,
    color: rgb(1, 1, 1),
  });

  currentY -= 22;

  // Payment IDs
  drawRow("Payment ID", data.paymentId);
  drawRow("Order ID", data.orderId);

  currentY -= 12;

  // Divider
  page.drawLine({
    start: { x: 50, y: currentY },
    end: { x: 545, y: currentY },
    thickness: 1,
    color: BORDER,
  });

  currentY -= 20;

  //-------------------------------------------------------
  // Fee Breakdown
  //-------------------------------------------------------
const COURSE_FEE = `INR ${data.amount.toLocaleString("en-IN")}`;

  page.drawText("Course Fee", {
    x: 55,
    y: currentY,
    size: 11,
    font: bold,
    color: DARK,
  });

  page.drawText(COURSE_FEE, {
    x: 470,
    y: currentY,
    size: 11,
    font: bold,
    color: DARK,
  });

  currentY -= 22;

  page.drawText("GST", {
    x: 55,
    y: currentY,
    size: 11,
    font: bold,
    color: DARK,
  });

  page.drawText("Included (18%)", {
    x: 455,
    y: currentY,
    size: 11,
    font: regular,
    color: GREEN,
  });

  currentY -= 22;

  // Divider
  page.drawLine({
    start: { x: 50, y: currentY },
    end: { x: 545, y: currentY },
    thickness: 1,
    color: BORDER,
  });

  currentY -= 26;

  //-------------------------------------------------------
  // TOTAL PAID BOX
  //-------------------------------------------------------

  page.drawRectangle({
    x: 50,
    y: currentY - 12,
    width: 495,
    height: 38,
    // borderRadius: 6,
    color: BLUE,
  });

  page.drawText("TOTAL PAID", {
    x: 65,
    y: currentY,
    size: 13,
    font: bold,
    color: rgb(1, 1, 1),
  });

  page.drawText(COURSE_FEE, {
    x: 455,
    y: currentY,
    size: 14,
    font: bold,
    color: rgb(1, 1, 1),
  });

  currentY -= 26;
    //-------------------------------------------------------
  // FOOTER
  //-------------------------------------------------------

  

  
  page.drawText("Email:", {
    x: 50,
    y: 120,
    size: 10,
    font: bold,
    color: DARK,
  });

  page.drawText("info@nityacloudtech.com", {
    x: 82,
    y: 120,
    size: 10,
    font: regular,
    color: DARK,
  });

  page.drawText("Website:", {
    x: 330,
    y: 120,
    size: 10,
    font: bold,
    color: DARK,
  });

  page.drawText("www.nityacloudtech.com", {
    x: 375,
    y: 120,
    size: 10,
    font: regular,
    color: DARK,
  });

  page.drawText(
    "Thank you for choosing Nitya CloudTech!",
    {
      x: 150,
      y: 68,
      size: 13,
      font: bold,
      color: BLUE,
    }
  );

  page.drawText(
    "This is a computer-generated receipt and does not require a signature.",
    {
      x: 140,
      y: 48,
      size: 9,
      font: regular,
      color: GRAY,
    }
  );

  //-------------------------------------------------------
  // SAVE PDF
  //-------------------------------------------------------

  const pdfBytes = await pdfDoc.save();

  return Buffer.from(pdfBytes);
}
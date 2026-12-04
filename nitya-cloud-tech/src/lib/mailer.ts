import "server-only";

import nodemailer from "nodemailer";

export function isSmtpConfigured(): boolean {
  const user = process.env.SMTP_USERNAME || process.env.EMAIL_USER || "";
  const pass = process.env.SMTP_PASSWORD || process.env.EMAIL_PASS || "";
  return Boolean(user && pass);
}

export function createMailerTransport() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USERNAME || process.env.EMAIL_USER || "";
  const pass = process.env.SMTP_PASSWORD || process.env.EMAIL_PASS || "";

  if (host) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
}

export function defaultFromAddress(): string {
  const from = process.env.SMTP_FROM;
  if (from) return from;
  const user = process.env.SMTP_USERNAME || process.env.EMAIL_USER || "no-reply@nityacloudtech.com";
  return `"Nitya CloudTech" <${user}>`;
}

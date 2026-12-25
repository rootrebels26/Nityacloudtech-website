import type { Metadata } from "next";
import "./globals.css";

import NavbarWrapper from "@/Components/NavbarWrapper";
import Y2KCanvasShell from "@/Components/y2k/Y2KCanvasShell";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import ChatbotVisibility from "@/Components/ChatbotVisibility";
import SmoothScrolling from "@/Components/smoothscrolling/SmoothScrolling";
import MetaPixel from "@/Components/MetaPixel";
import { ThemeProvider } from "@/Components/theme/theme-provider";
import { ThemeScript } from "@/Components/theme/theme-script";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.nityacloudtech.com"),
  title: {
    default: "Nitya CloudTech | IT Training, Consulting & Talent Solutions",
    template: "%s | Nitya CloudTech",
  },
  description:
    "Nitya CloudTech provides industry-focused IT training, consulting solutions, and trained talent support in Data Engineering, Cloud, AI, Power BI, and Microsoft Fabric.",
  keywords: [
    "IT Training",
    "IT Consulting",
    "Talent Solutions",
    "Microsoft Fabric Training",
    "Data Engineering Training",
    "Power BI Training",
    "Data Science Course",
    "AI ML Course",
    "Cloud Consulting",
    "Hire Trained IT Talent",
  ],
  verification: {
    google: "PWI5aIxVcKIEbemKudaVOcDMsH4dJTn6mdF3CJejYr8",
  },
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "Nitya CloudTech | IT Training, Consulting & Talent Solutions",
    description:
      "We train students, freshers, and professionals â€” and help companies hire skilled talent and build scalable technology solutions.",
    url: "https://www.nityacloudtech.com",
    siteName: "Nitya CloudTech",
    type: "website",
    images: [
      {
        url: "/images/nityacloudtech.webp",
        width: 1200,
        height: 630,
        alt: "Nitya CloudTech - IT Training, Consulting and Talent Solutions",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "IT Training, Consulting & Talent Solutions | Nitya CloudTech",
    description:
      "Industry-focused IT training, consulting solutions, and trained talent support in Data, Cloud, AI and Microsoft Fabric.",
    images: ["/images/nityacloudtech.webp"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Runtime-loaded brand font with a system fallback: the production build
            no longer depends on next/font's internal font module. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          crossOrigin="anonymous"
          href="https://fonts.googleapis.com/css2?family=Edu+VIC+WA+NT+Hand:wght@400..700&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@600;700;800&family=Sora:wght@400;600;700&display=swap"
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeScript />
        <ThemeProvider>
          <Script
            src="https://checkout.razorpay.com/v1/checkout.js"
            strategy="lazyOnload"
          />
          <MetaPixel />

          <main className="marketing-surface overflow-x-clip">
            <SmoothScrolling />
            <Y2KCanvasShell navbar={<NavbarWrapper />}>{children}</Y2KCanvasShell>
          </main>

          <ChatbotVisibility />
          <Analytics />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  );
}
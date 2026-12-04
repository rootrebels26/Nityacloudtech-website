import type { Metadata } from "next";
import ProgramsPageClient from "./ProgramsPageClient";

export const metadata: Metadata = {
 title: "Live, Workshop & Recorded Programs in Data Engineering & AI",
  description:
    "Explore industry-ready programs including live lectures, workshops, and self-paced courses designed to help learners build in-demand skills in Cloud Computing, Full Stack Development, and Software Development.",
  alternates: {
    canonical: "/programs",
  },
  openGraph: {
 title: "Live, Workshop & Recorded Programs in Data Engineering & AI",
    description:
      "Explore live lectures, workshops, and self-paced courses built for practical learning and job-ready skills.",
    url: "https://www.nityacloudtech.com/programs",
    siteName: "Nitya CloudTech",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Live, Workshop & Recorded Programs in Data Engineering & AI",
    description:
      "Explore live lectures, workshops, and self-paced courses built for practical learning and job-ready skills.",
  },
};

export default function ProgramsPage() {
  return <ProgramsPageClient />;
}
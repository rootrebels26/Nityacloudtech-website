import Link from "next/link";

import AboutOverviewSection from "@/Components/AboutOverviewSection";
import AiToolsSection from "@/Components/AiToolsSection";
import FaqSection from "@/Components/FaqSection";
import FeaturedPrograms from "@/Components/FeaturedSection";
import FinalCTA from "@/Components/FinalCTA";
import Footer from "@/Components/Footer";
import HomeHero from "@/Components/HomeHero";
import PlacedStudentsSection from "@/Components/PlacedStudentsSection";
import ServicesSection from "@/Components/ServicesSection";
import TestimonialsSection from "@/Components/TestimonialsSection";
import TrainingToDeployment from "@/Components/TrainingDeployment";
import TrustedPartnersStrip from "@/Components/TrustedPartnerStrips";
import WhatWeDo from "@/Components/WhatWeDo";

/**
 * Homepage structure (top to bottom):
 * offer → hero → trust → what we do → programs → journey → services →
 * AI tools → outcomes → testimonials → about → FAQ → final CTA → footer.
 *
 * Every section is an existing branded component; the AI tools section links
 * only to in-app product pages (no external interview deployment).
 */
export default function Home() {
  return (
    <div className="marketing-surface">
      <div className="border-b border-blue-900/10 bg-blue-950 px-4 py-2.5 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <p className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-[13px]">
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-950">
              Enrolment open
            </span>
            <span className="text-blue-100">
              New batches for Microsoft Fabric, Databricks and combined programs.
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/programs"
              className="rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Browse programs
            </Link>
            <Link
              href="/contact"
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-blue-950 transition hover:bg-blue-50"
            >
              Talk to us →
            </Link>
          </div>
        </div>
      </div>

      <HomeHero />
      <TrustedPartnersStrip />
      <WhatWeDo />
      <FeaturedPrograms />
      <TrainingToDeployment />
      <ServicesSection />
      <AiToolsSection />
      <PlacedStudentsSection />
      <TestimonialsSection />
      <AboutOverviewSection />
      <FaqSection />
      <FinalCTA />
      <Footer />
    </div>
  );
}

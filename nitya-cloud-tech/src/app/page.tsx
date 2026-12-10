import Link from "next/link";

import AboutOverviewSection from "@/Components/AboutOverviewSection";
import AiToolsSection from "@/Components/AiToolsSection";
import FaqSection from "@/Components/FaqSection";
import FeaturedPrograms from "@/Components/FeaturedSection";
import FinalCTA from "@/Components/FinalCTA";
import Footer from "@/Components/Footer";
import HomeHero from "@/Components/HomeHero";
import WorkflowDashboard from "@/Components/WorkflowDashboard";
import PlacedStudentsSection from "@/Components/PlacedStudentsSection";
import ServicesSection from "@/Components/ServicesSection";
import TestimonialsSection from "@/Components/TestimonialsSection";
import TrainingToDeployment from "@/Components/TrainingDeployment";
import TrustedPartnersStrip from "@/Components/TrustedPartnerStrips";
import WhatWeDo from "@/Components/WhatWeDo";

export default function Home() {
  return (
    <div>
      <div className="border-b-2 border-[#111111] bg-[#111111] px-4 py-2.5 text-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <p className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-[13px]">
            <span className="font-y2k-mono rounded border border-[#111111] bg-[#7CFF00] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#111111]">
              Enrolment open
            </span>
            <span className="text-slate-200">
              New batches for Microsoft Fabric, Databricks and combined programs.
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/programs"
              className="rounded-lg border border-white/30 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Browse programs
            </Link>
            <Link
              href="/contact"
              className="rounded-lg border border-[#111111] bg-[#8AB8FE] px-3 py-1 text-xs font-bold text-[#111111] transition hover:bg-[#7CFF00]"
            >
              Talk to us →
            </Link>
          </div>
        </div>
      </div>

      <HomeHero />
      <WorkflowDashboard />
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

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
      <div className="border-b border-[#2D3472] bg-[#202658] px-4 py-2.5 text-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 text-center sm:flex-row sm:text-left">
          <p className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-[13px]">
            <span className="rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#3B5BDB]">
              Enrolment Open
            </span>
            <span className="text-slate-200">
              New live batches for Microsoft Fabric, Databricks &amp; combined data engineering tracks.
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/programs"
              className="rounded-md border border-white/25 px-3 py-1 text-xs font-medium text-white transition hover:bg-white/10"
            >
              Browse Programs
            </Link>
            <Link
              href="/contact?type=consulting"
              className="rounded-md bg-white px-3 py-1 text-xs font-semibold text-[#202658] transition hover:bg-[#EEF2FF]"
            >
              Talk to Us →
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

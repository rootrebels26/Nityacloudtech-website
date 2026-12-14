import AboutOverviewSection from "@/Components/AboutOverviewSection";
import AnnouncementBanner, {
  DEFAULT_HOMEPAGE_BANNER,
  type HomepageBannerConfig,
} from "@/Components/AnnouncementBanner";
import CertificateShowcaseSection from "@/Components/CertificateShowcaseSection";
import FaqSection from "@/Components/FaqSection";
import FeaturedPrograms from "@/Components/FeaturedSection";
import FinalCTA from "@/Components/FinalCTA";
import Footer from "@/Components/Footer";
import HomeHero from "@/Components/HomeHero";
import { Reveal } from "@/Components/motion/Reveal";
import MentorsAndOutcomesSection from "@/Components/MentorsAndOutcomesSection";
// NOTE: The public homepage no longer renders the AI Resume Builder / AI Interview
// Coach product showcase. Those products remain fully functional inside the
// authenticated learner and admin portals; only public promotion was removed.
import WorkflowDashboard from "@/Components/WorkflowDashboard";
import PlacedStudentsSection from "@/Components/PlacedStudentsSection";
import ServicesSection from "@/Components/ServicesSection";
import TestimonialsSection from "@/Components/TestimonialsSection";
import TrainingToDeployment from "@/Components/TrainingDeployment";
import TrustedPartnersStrip from "@/Components/TrustedPartnerStrips";
import WhatWeDo from "@/Components/WhatWeDo";

// Cache the rendered homepage (ISR). Revalidates every 60s so admin-edited
// banner copy still appears quickly, while repeat visits are served instantly.
export const revalidate = 60;

async function loadHomepageBanner(): Promise<HomepageBannerConfig> {
  const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${backendUrl}/api/v1/public/homepage-banner`, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return DEFAULT_HOMEPAGE_BANNER;
    const data = (await res.json()) as Partial<HomepageBannerConfig>;
    return { ...DEFAULT_HOMEPAGE_BANNER, ...data };
  } catch {
    return DEFAULT_HOMEPAGE_BANNER;
  }
}

export default async function Home() {
  const banner = await loadHomepageBanner();

  return (
    <div>
      <AnnouncementBanner banner={banner} />
      <HomeHero />
      <WorkflowDashboard />
      <Reveal>
        <TrustedPartnersStrip />
      </Reveal>
      <Reveal>
        <WhatWeDo />
      </Reveal>
      <FeaturedPrograms />
      <Reveal>
        <MentorsAndOutcomesSection />
      </Reveal>
      <TrainingToDeployment />
      <ServicesSection />
      <Reveal>
        <PlacedStudentsSection />
      </Reveal>
      <TestimonialsSection />
      <Reveal>
        <AboutOverviewSection />
      </Reveal>
      <Reveal>
        <FaqSection />
      </Reveal>
      <Reveal>
        <CertificateShowcaseSection />
      </Reveal>
      <Reveal>
        <FinalCTA />
      </Reveal>
      <Footer />
    </div>
  );
}

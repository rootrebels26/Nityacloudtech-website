import dynamic from "next/dynamic";
import AnnouncementBanner, {
  DEFAULT_HOMEPAGE_BANNER,
  type HomepageBannerConfig,
} from "@/Components/AnnouncementBanner";
import FeaturedPrograms from "@/Components/FeaturedSection";
import Footer from "@/Components/Footer";
import HomeHero from "@/Components/HomeHero";
import { Reveal } from "@/Components/motion/Reveal";
import TrustedPartnersStrip from "@/Components/TrustedPartnerStrips";
import WhatWeDo from "@/Components/WhatWeDo";
import WorkflowDashboard from "@/Components/WorkflowDashboard";

const ProductShowcase3D = dynamic(() => import("@/Components/ProductShowcase3D"));
const MentorsAndOutcomesSection = dynamic(() => import("@/Components/MentorsAndOutcomesSection"));
const TrainingToDeployment = dynamic(() => import("@/Components/TrainingDeployment"));
const ServicesSection = dynamic(() => import("@/Components/ServicesSection"));
const PlacedStudentsSection = dynamic(() => import("@/Components/PlacedStudentsSection"));
const TestimonialsSection = dynamic(() => import("@/Components/TestimonialsSection"));
const AboutOverviewSection = dynamic(() => import("@/Components/AboutOverviewSection"));
const FaqSection = dynamic(() => import("@/Components/FaqSection"));
const CertificateShowcaseSection = dynamic(() => import("@/Components/CertificateShowcaseSection"));
const FinalCTA = dynamic(() => import("@/Components/FinalCTA"));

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
      <ProductShowcase3D />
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

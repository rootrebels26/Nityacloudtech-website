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
import MentorsAndOutcomesSection from "@/Components/MentorsAndOutcomesSection";
import ProductShowcase3D from "@/Components/ProductShowcase3D";
import WorkflowDashboard from "@/Components/WorkflowDashboard";
import PlacedStudentsSection from "@/Components/PlacedStudentsSection";
import ServicesSection from "@/Components/ServicesSection";
import TestimonialsSection from "@/Components/TestimonialsSection";
import TrainingToDeployment from "@/Components/TrainingDeployment";
import TrustedPartnersStrip from "@/Components/TrustedPartnerStrips";
import WhatWeDo from "@/Components/WhatWeDo";

export const dynamic = "force-dynamic";

async function loadHomepageBanner(): Promise<HomepageBannerConfig> {
  const backendUrl = process.env.BACKEND_URL || "http://127.0.0.1:8000";
  try {
    const res = await fetch(`${backendUrl}/api/v1/public/homepage-banner`, {
      cache: "no-store",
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
      <ProductShowcase3D />
      <WorkflowDashboard />
      <TrustedPartnersStrip />
      <WhatWeDo />
      <FeaturedPrograms />
      <MentorsAndOutcomesSection />
      <TrainingToDeployment />
      <ServicesSection />
      <PlacedStudentsSection />
      <TestimonialsSection />
      <AboutOverviewSection />
      <FaqSection />
      <CertificateShowcaseSection />
      <FinalCTA />
      <Footer />
    </div>
  );
}

import Footer from "@/Components/Footer";
import ConsultingCTA from "./components/ConsultingCta";
import ConsultingHero from "./components/ConsultingHero";
import FeaturedSolutions from "./components/FeaturedSolution";
import IndustriesSection from "./components/IndustriesSection";
import ProcessSection from "./components/ProcessSection";
import ServicesGrid from "./components/ServicesGrid";
import TrustedStrip from "./components/TrustedStrip";
import WhyChooseUs from "./components/WhyChooseUs";

export default function ConsultingPage() {
  return (
    <main className="overflow-hidden bg-white">
      <ConsultingHero />
      <TrustedStrip />
      <ServicesGrid/>
      <ProcessSection/>
      <FeaturedSolutions/>
      <IndustriesSection/>
      <WhyChooseUs/>
      <ConsultingCTA/>
      <Footer/>
    </main>
  );
}
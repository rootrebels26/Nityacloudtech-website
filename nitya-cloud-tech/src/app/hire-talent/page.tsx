import Hero from "./components/HeroSection";
import HiringProcess from "./components/HiringProcess";
import Stats from "./components/Stats";
import TalentDomains from "./components/TalentDomains";
import TrustedPartners from "./components/TrustedPartners";
import WhyHire from "./components/WhyHire";
import CTA from "./components/CTA";
import Footer from "@/Components/Footer";

export default function HireTalentPage() {
  return (
    <main className="overflow-hidden bg-white">
      <Hero />
      <TrustedPartners />
      <WhyHire/>
      <TalentDomains/>
      <HiringProcess/>
      <Stats/>
      <CTA/>
      <Footer/>
    </main>
  );
}
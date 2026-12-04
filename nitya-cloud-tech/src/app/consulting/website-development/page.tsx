import Footer from "@/Components/Footer";

import WebsiteHero from "../components/website-development/WebsiteHero";
import WebsiteSolutions from "../components/website-development/WebsiteSolutions";
import WhyChooseWebsite from "../components/website-development/WhyChooseWebsite";
import WebsiteProcess from "../components/website-development/WebsiteProcess";
import WebsiteCTA from "../components/website-development/WebsiteCTA";

export default function WebsiteDevelopmentPage() {
  return (
    <main className="overflow-hidden bg-white">
      <WebsiteHero />
      <WebsiteSolutions />
      <WhyChooseWebsite />
      <WebsiteProcess />
      <WebsiteCTA />
      <Footer />
    </main>
  );
}
import { programs } from "../data/programData";
import { notFound } from "next/navigation";
import dynamic from "next/dynamic";
import ProgramOverviewSection from "./component/ProgramOverviewSection";
import HeroSection from "./component/HeroSection";
import ProgramHighlights from "./component/ProgramHighlights";
import Footer from "@/Components/Footer";
// import LiveEnrollmentToast from "./component/LiveEnrollmentToast";
// import ProgramConversionBoosters from "./component/ProgramConversionBoosters";
import StructuredLearningSection from "./component/StructureLearningSection";
import QuickCourseNavigator from "./component/QuickCourseNavigator";
import ProgramFAQSection from "./component/ProgramFaqSection";
import HypePopup from "./component/HypePopup";

const CurriculumTimeline = dynamic(() => import("./component/CurriculumSection"));
const CareerSection = dynamic(() => import("./component/CareerSection"));
const OpportunitySection = dynamic(() => import("./component/OpportunitySection"));
const TestimonialsSection = dynamic(() => import("./component/TestimonialsSection"));
const PayStructure = dynamic(() => import("./component/PayStructure"));

type ProgramKey = keyof typeof programs;

interface PageProps {
  params: Promise<{
    slug: string;
  }>;
}

export default async function ProgramPage({ params }: PageProps) {
  const { slug } = await params;
  const program = programs[slug as ProgramKey];

  if (!program) {
    notFound();
  }

  // const showLiveEnrollmentToast = slug === "microsoft-fabric-data-engineer";

  return (
    <>
      <main className="min-h-screen bg-slate-50">
        <HeroSection
          title={program.title}
          description={program.description}
          duration={program.duration}
          slug={slug}
        />
        {slug === "microsoft-fabric-data-engineer" && <HypePopup />}

        <QuickCourseNavigator />

       <div id="overview">
         <ProgramOverviewSection overview={program.overview} />
      </div>

        <ProgramHighlights highlights={program.highlights} />
        <StructuredLearningSection/>
        <div id="curriculum">
         <CurriculumTimeline curriculum={program.curriculum} />
       </div>

        <div id="career">
        <CareerSection
        internship={program.internship}
        careerSupport={program.careerSupport}
          />
        </div>
        <OpportunitySection opportunities={program.outcomes} />

        <TestimonialsSection slug={slug} />

        <div id="pricing">
         <PayStructure slug={slug} />
        </div>

        {slug === "microsoft-fabric-data-engineer" && (
        <ProgramFAQSection />
         )}

        {/* <ProgramConversionBoosters
         slug={slug}
          whatsappNumber="918879994576"/> */}
        {/* {showLiveEnrollmentToast && <LiveEnrollmentToast />} */}
      </main>

      <Footer />
    </>
  );
}
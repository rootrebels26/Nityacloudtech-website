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

const API_BASE =
  process.env.API_INTERNAL_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://127.0.0.1:8000";

async function fetchDbCourse(slug: string) {
  try {
    const res = await fetch(`${API_BASE}/api/v1/public/courses/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      title?: string;
      short_description?: string;
      description?: string;
      duration?: string;
      overview?: string;
      highlights?: (string | { title: string; desc: string })[];
      outcomes?: string[];
      roadmap?: { phase: string; topics: string[] }[];
      curriculum?: { phase: string; topics: string[] }[];
      internship?: string[];
      career_support?: string[];
    };
  } catch {
    return null;
  }
}

export default async function ProgramPage({ params }: PageProps) {
  const { slug } = await params;
  const staticProgram = programs[slug as ProgramKey];
  const dbCourse = await fetchDbCourse(slug);

  if (!staticProgram && !dbCourse) {
    notFound();
  }

  const program = {
    title: dbCourse?.title || staticProgram?.title || slug,
    description: dbCourse?.short_description || dbCourse?.description || staticProgram?.description || "",
    duration: dbCourse?.duration || staticProgram?.duration || "Instructor-Led Program",
    overview: dbCourse?.overview || staticProgram?.overview || "",
    highlights:
      dbCourse?.highlights && dbCourse.highlights.length > 0
        ? dbCourse.highlights.map((item) =>
            typeof item === "string" ? { title: item, desc: "" } : item,
          )
        : staticProgram?.highlights || [],
    curriculum:
      dbCourse?.roadmap && dbCourse.roadmap.length > 0
        ? dbCourse.roadmap
        : dbCourse?.curriculum && dbCourse.curriculum.length > 0
          ? dbCourse.curriculum
          : staticProgram?.curriculum || [],
    outcomes:
      dbCourse?.outcomes && dbCourse.outcomes.length > 0
        ? dbCourse.outcomes
        : staticProgram?.outcomes || [],
    internship:
      dbCourse?.internship && dbCourse.internship.length > 0
        ? dbCourse.internship
        : staticProgram?.internship || [],
    careerSupport:
      dbCourse?.career_support && dbCourse.career_support.length > 0
        ? dbCourse.career_support
        : staticProgram?.careerSupport || [],
  };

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
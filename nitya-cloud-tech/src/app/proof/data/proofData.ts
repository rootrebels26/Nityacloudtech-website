export interface SuccessStory {
  id: number;
  name: string;
  role: string;
  location: string;
  outcome: string;
  course: string;
  summary: string;
  screenshot: string;
  featured?: boolean;
  source: "WhatsApp" | "LinkedIn" | "Email";
}

export interface ProofItem {
  id: number;
  title: string;
  category:
    | "Placement"
    | "Feedback"
    | "LinkedIn Review"
    | "Certification"
    | "Inquiry"
    | "Workshop Response"
    | "Project Outcomes";

  image: string;
  person?: string;
  source: "WhatsApp" | "LinkedIn" | "Email";
}

export interface Review {
  id: number;
  name: string;
  course: string;
  rating: number;
  feedback: string;
  tag: "Live Program" | "Workshop" | "Recorded" | "Internship";
  source?: "WhatsApp" | "LinkedIn" | "Email";
}

export const successStories: SuccessStory[] = [
  {
    id: 1,
    name: "Fabric Data Engineer Learner",
    role: "Fabric Data Engineer",
    location: "Australia",
    outcome: "$100K Package",
    course: "Microsoft Fabric Data Engineer Program",
    summary:
      "The learner shared that the course, especially the project part, helped build clear end-to-end practical understanding and confidence during interviews, which made a strong impression on interviewers.",
    screenshot: "/images/proof/australia.webp",
    featured: true,
    source: "WhatsApp",
  },
];

export const proofItems: ProofItem[] = [
  {
    id: 1,
    title: "Placement appreciation message",
    category: "Placement",
    image: "/images/proof/subhradyuti-jana.webp",
    person: "Subhradyuti Jana",
    source: "WhatsApp",
  },
  {
    id: 2,
    title: "LinkedIn appreciation for hands-on Microsoft Fabric training",
    category: "LinkedIn Review",
    image: "/images/proof/yinka-d-balogun.webp",
    person: "Yinka D. Balogun",
    source: "LinkedIn",
  },
   {
    id: 3,
    title: "Placement appreciation message",
    category: "Placement",
    image: "/images/proof/deepak-chauhan.webp",
    person: "Deepak Chauhan",
    source: "WhatsApp",
  },
  {
    id: 4,
    title: "Learner feedback collage from training sessions",
    category: "Feedback",
    image: "/images/proof/whatsapp3.webp",
    person: "Learner Feedback",
    source: "WhatsApp",
  },
  {
    id: 5,
    title: "DP-700 certification achievement mentioning Aditya Chandak",
    category: "Certification",
    image: "/images/proof/ranjith.webp",
    person: "Ranjith T R",
    source: "LinkedIn",
  },
  {
    id: 6,
    title: "Referral-based inquiry from interested learner",
    category: "Inquiry",
    image: "/images/proof/kalpana.webp",
    person: "Kalpana",
    source: "WhatsApp",
  },
  {
    id: 7,
    title: "Instructor appreciation comment on LinkedIn",
    category: "LinkedIn Review",
    image: "/images/proof/laxmikant-t.webp",
    person: "Laxmikant T.",
    source: "LinkedIn",
  },
   {
    id: 8,
    title: "Placement appreciation message",
    category: "Placement",
    image: "/images/proof/akash-mali.webp",
    person: "Akash Mali",
    source: "WhatsApp",
  },
  {
    id: 9,
    title: "Learner requesting recordings after interview preparation",
    category: "Feedback",
    image: "/images/proof/email.webp",
    person: "Kshitij Bansal",
    source: "Email",
  },
  {
    id: 10,
    title: "Feedback on hands-on great learning experience.",
    category: "Workshop Response",
    image: "/images/proof/whatsapp5.webp",
    person: "Learner Feedback",
    source: "WhatsApp",
  },
  {
    id: 11,
    title: "Short WhatsApp feedback on hands-on production-ready exposure",
    category: "Feedback",
    image: "/images/proof/bhaskar.webp",
    person: "Bhaskar",
    source: "WhatsApp",
  },
  {
    id: 12,
    title: "Recommendation for practical, real-world training approach",
    category: "Feedback",
    image: "/images/proof/whatsapp8.webp",
    person: "Learner Feedback",
    source: "WhatsApp",
  },
  {
  id: 13,
  title: "Power BI Dashboard created by learner (Data Analysis Journey)",
  category: "Project Outcomes",
  image: "/images/proof/bhoomika-batham.webp",
  person: "Bhoomika Batham",
  source: "LinkedIn",
},
{
  id: 14,
  title: "Road Accident Analysis Dashboard created by learner",
  category: "Project Outcomes",
  image: "/images/proof/sakshi-amble.webp",
  person: "Sakshi Ambule",
  source: "LinkedIn",
},
{
  id: 15,
  title: "Appreciation for detailed explanation and clarity",
  category: "Feedback",
  image: "/images/proof/mehal.webp",
  person: "Mehal",
  source: "WhatsApp",
},
{
  id: 16,
  title: "Feedback praising real-world, hands-on training depth",
  category: "Feedback",
  image: "/images/proof/dwijen-barua.webp",
  person: "Dwijen Barua",
  source: "WhatsApp",
},
{
  id: 17,
  title: "Detailed appreciation of teaching quality and ETL depth",
  category: "Feedback",
  image: "/images/proof/javadeva-kalmath.webp",
  person: "Jayadeva Kalmath",
  source: "WhatsApp",
},
{
  id: 18,
  title: "Feedback highlighting practical sessions and real-time learning",
  category: "Feedback",
  image: "/images/proof/karthik.webp",
  person: "Karthik",
  source: "WhatsApp",
},
{
  id: 19,
  title: "Learner showing interest after demo class and asking about enrollment",
  category: "Inquiry",
  image: "/images/proof/prasad.webp",
  person: "Prasad",
  source: "WhatsApp",
},
{
  id: 20,
  title: "Beginner feedback appreciating project-based learning and clarity",
  category: "Feedback",
  image: "/images/proof/jinu-g.webp",
  person: "Jinu G",
  source: "WhatsApp",
},
];

export const reviews: Review[] = [
  {
    id: 1,
    name: "Yinka D. Balogun",
    course: "Microsoft Fabric Hands-on Training",
    rating: 5,
    feedback:
      "The learner appreciated the practical explanation style, availability for support, and access to a Fabric account for practice after each class.",
    tag: "Live Program",
    source: "LinkedIn",
  },
  {
    id: 2,
    name: "Laxmikant T.",
    course: "Microsoft Fabric Instructor-led Training",
    rating: 5,
    feedback:
      "The learner highlighted that Aditya explains technical concepts clearly and appreciated both the teaching style and the overall learning experience.",
    tag: "Live Program",
    source: "LinkedIn",
  },
  {
    id: 3,
    name: "Pratik Sonawane",
    course: "Microsoft Fabric Training Project",
    rating: 5,
    feedback:
      "The project-based sessions were extremely useful for someone with limited practical exposure. It’s a great starting point for anyone beginning their journey.",
    tag: "Workshop",
    source: "WhatsApp",
  },
  {
    id: 4,
    name: "Faiys",
    course: "Microsoft Fabric Data Engineer Program",
    rating: 5,
    feedback:
      "The learner shared that the project component helped them explain the full end-to-end workflow confidently in interviews and contributed to a role in Australia.",
    tag: "Live Program",
    source: "WhatsApp",
  },
];
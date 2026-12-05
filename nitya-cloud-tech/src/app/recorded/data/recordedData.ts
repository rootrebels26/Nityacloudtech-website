export interface RecordedVideo {
  title: string;
  vdoCipherVideoId: string;
}

export interface RecordedCourse {
  slug: string;
  title: string;
  description: string;
  duration: string;
  level: string;
  image: string;

  price: number;
  discountedPrice: number;
  rating: number;
  students: number;

  overview: string;
  curriculum: string[];
  videos?:RecordedVideo[];

  // 🔥 ADD THESE
  type: "recorded";
  whatsappLink: string;
}
export const recordedCourses: RecordedCourse[] = [
  {
    slug: "microsoft-fabric",
    title: "Microsoft Fabric Data Engineering",
    description:
      "Learn end-to-end data engineering using Microsoft Fabric, Lakehouse, and real-world pipelines.",
    duration: "4 Hours",
    level: "Intermediate",
    image: "/recorded_images/microsoft-fabric.webp",

    price: 11000,
     discountedPrice: 8000,
    rating: 4.7,
    students: 120,

    overview:
      "This course covers Microsoft Fabric, Lakehouse architecture, pipelines, and real-world enterprise data engineering workflows.",

    curriculum: [
      "Introduction to Microsoft Fabric",
      "Lakehouse Architecture",
      "Data Pipelines & ETL",
      "Real-world Project",
    ],
    videos: [
  {
    title: "Introduction to Microsoft Fabric",
    vdoCipherVideoId: "8da306b88e1345f8997f8ca06725f832"
  }
],
    type: "recorded",
  whatsappLink: "https://chat.whatsapp.com/Gp5U2hCRD8H4oQKIyRMkEZ",
  },

  {
    slug: "powerbi",
    title: "Power BI Dashboard Mastery",
    description:
      "Build professional dashboards, learn DAX, and create business reports with real datasets.",
    duration: "5+ Hours",
    level: "Beginner to Intermediate",
    image: "/recorded_images/power-bi.webp",

    price: 9999,
    discountedPrice: 7000,
    rating: 4.6,
    students: 95,

    overview:
      "Learn Power BI from scratch including data modeling, DAX, and dashboard creation.",

    curriculum: [
      "Power BI Basics",
      "Data Modeling",
      "DAX Functions",
      "Dashboard Project",
    ],
     type: "recorded",
  whatsappLink: "https://chat.whatsapp.com/COOep5ckZQ3CclyEFHSBI5",
  },

  {
    slug: "sql",
    title: "SQL for Data Analysis",
    description:
      "Master SQL from basics to advanced queries used in real-world analytics.",
    duration: "4+ Hours",
    level: "Beginner",
    image: "/recorded_images/data-analyst.webp",

    price: 6999,
    discountedPrice: 5999,
    rating: 4.5,
    students: 80,

    overview:
      "Complete SQL course covering queries, joins, aggregations, and analytics use cases.",

    curriculum: [
      "SQL Basics",
      "Joins & Filtering",
      "Advanced Queries",
      "Real-world Use Cases",
    ],
     type: "recorded",
  whatsappLink: "https://chat.whatsapp.com/B8WCwuvthSM2E39zqlq6GL",
  },
];
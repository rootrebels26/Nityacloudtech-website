export interface Workshop {
  slug: string;
  title: string;
  category: string;
  duration: string;
  fees: number;
  level: string;
  image: string;
  description: string;
  type:"workshop";
  features?: string[];
  whatsappLink: string;
  zoomMeetingLink?: string;
  coupons?: string[];
}

export const workshops: Workshop[] = [
  {
    slug: "ai-ml",
    title: "AI & Machine Learning Workshop",
    category: "AI-ML",
    duration: "1 Day",
    fees:0,
    level: "Beginner to Intermediate",
    image: "/workshop_images/ai-ml.webp",
    description:
      "Learn fundamentals of AI, ML models, and real-world applications with hands-on sessions.",
    type: "workshop",
    features: [
  "Introduction to AI & Machine Learning",
  "Hands-on ML Model Demonstration",
  "Real-World AI Applications",
],
    whatsappLink: "https://chat.whatsapp.com/E0fzoaeilSqJmtxmENEZR8",
  },
  {
    slug: "data-science",
    title: "Data Science Bootcamp",
    category: "Data Science",
    duration: "1 Day",
    fees:49,
    level: "Beginner",
    image: "/workshop_images/data-science.webp",
    description:
      "Explore data analysis, visualization, and basic machine learning techniques.",
     type: "workshop",
     features: [
  "Data Analysis Fundamentals",
  "Data Visualization Techniques",
  "Machine Learning Basics",
  "Hands-on Practical Exercises",
], 
   whatsappLink: "https://chat.whatsapp.com/BE5whTZ21NZ7qPwSuYmcx8",
     
  },
  {
    slug: "microsoft-fabric",
    title: "Microsoft Fabric Workshop",
    category: "Cloud & Data",
    duration: "30 min",
    fees:49,
    level: "Intermediate",
    image: "/workshop_images/ms-dataengineer.webp",
    description:
      "Hands-on training on Microsoft Fabric, data pipelines, and cloud analytics.",
     type: "workshop",
     features: [
      "Industry-Level Fabric Project Demo",
      "Azure Vs Microsoft Fabric",
"DP-700 Certification Guidance",
 "Career & Interview Insights"],
      whatsappLink: "https://chat.whatsapp.com/E17tLbNL8BuKyfXKfdwqJe",
    },
//   {
//   slug: "powerbi",
//   title: "Power BI Workshop",
//   category: "Data Visualization",
//   duration: "1 Day",
//   fees:49,
//   level: "Beginner to Intermediate",
//   image: "/workshop_images/powerbi.webp",
//   description:
//     "Learn to create interactive dashboards and reports using Power BI. Work with real datasets and gain hands-on experience in business intelligence tools.",
//    type: "workshop",
//     whatsappLink: "https://chat.whatsapp.com/RECORDED_FABRIC_LINK",
// },

{
  slug: "data-analyst",
  title: "Data Analyst / Power-Bi Workshop",
  category: "Data Analytics",
  duration: "15 Day",
  fees:0,
  level: "Beginner",
  image: "/workshop_images/data-analysts.webp",
  description:
    "Understand the fundamentals of data analysis, including Power BI, SQL, and visualization techniques. Learn how to extract insights from real-world data.",
   type: "workshop",
   features: [
  "Excel for Data Analysis",
  "SQL Fundamentals",
  "Power BI Dashboard Creation",
  "Business Analytics Concepts",
   "Real Dataset Practice",
  "Industry Expert Guidance",
],
    whatsappLink: "https://chat.whatsapp.com/GxZiWUY54xaIfFG3o5AUen?s=cl&p=i&ilr=4",
  },

{
  slug: "python-programming",
  title: "Python Programming Workshop",
  category: "Programming",
  duration: "1 Day",
  fees:49,
  level: "Beginner",
  image: "/workshop_images/python.webp",
  description:
    "Start your programming journey with Python. Learn syntax, logic building, and real-world applications with hands-on exercises and mini projects.",
   type: "workshop",
   features: [
  "Python Fundamentals",
  "Logic Building & Problem Solving",
  "Hands-on Coding Exercises",
  "Mini Project Development",
],
    whatsappLink: "https://chat.whatsapp.com/IhcdDy51ecu6cG0Ecpu0Ls",
}
];
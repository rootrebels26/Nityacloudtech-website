type Testimonial = {
  name: string;
  role: string;
  message: string;
  rating: number;
};

type TestimonialsData = {
  [key: string]: Testimonial[];
};

export const testimonialsData: TestimonialsData = {
"ai-ml": [
  {
    name: "Rohit Verma",
    role: "AI/ML Student",
    message:
      "The hands-on projects really helped me understand real-world ML workflows and deployment.",
    rating: 5,
  },
  {
    name: "Sneha Patil",
    role: "Computer Science Student",
    message:
      "I liked how concepts were explained with practical examples instead of just theory.",
    rating: 4,
  },
  {
    name: "Aman Gupta",
    role: "Engineering Student",
    message:
      "The exposure to real datasets and model training made a big difference in my learning.",
    rating: 5,
  },
  {
    name: "Neha Sharma",
    role: "AI Enthusiast",
    message:
      "Great learning experience with proper guidance on tools like Python, Pandas, and ML models.",
    rating: 4,
  }
],
 "data-analyst": [
  {
    name: "Priya Mehta",
    role: "Data Analyst Learner",
    message:
      "I gained confidence in working with Excel, SQL, and Power BI through practical assignments.",
    rating: 5,
  },
  {
    name: "Kunal Shah",
    role: "Business Analytics Student",
    message:
      "The projects were very close to industry use cases which helped me understand data better.",
    rating: 4,
  },
  {
    name: "Anjali Desai",
    role: "Graduate Student",
    message:
      "The training made data visualization much easier to understand with real examples.",
    rating: 5,
  },
  {
    name: "Vikas Yadav",
    role: "Aspiring Data Analyst",
    message:
      "It helped me improve my analytical thinking and work with real datasets confidently.",
    rating: 4,
  }
],
"data-science": [
  {
    name: "Mohan Choudhary",
    role: "Cloud Student",
    message:
      "Great introduction to cloud concepts with hands-on labs and real scenarios.",
    rating: 5,
  },
  {
    name: "Ritika Jain",
    role: "Data Science Student",
    message:
      "The course helped me understand data preprocessing, visualization, and model building step by step.",
    rating: 5,
  },
  {
    name: "Aditya Kulkarni",
    role: "Engineering Student",
    message:
      "I really liked how real-world datasets were used to explain complex data science concepts.",
    rating: 4,
  },
  {
    name: "Pooja Nair",
    role: "Aspiring Data Scientist",
    message:
      "The practical assignments made it easier to apply concepts like regression and classification.",
    rating: 5,
  },
  {
    name: "Siddharth Singh",
    role: "Final Year Student",
    message:
      "A well-structured program that covers both basics and advanced topics in a simple way.",
    rating: 4,
  },
  {
    name: "Kavya Reddy",
    role: "Data Enthusiast",
    message:
      "The learning approach is very practical and helped me build confidence in working with data.",
    rating: 5,
  }
],
   "microsoft-fabric-data-engineer": [
  {
    name: "Ajit Patil",
    role: "Data Engineering Student",
    message:
      "The training is hands-on with production-ready Fabric workloads and real-time exposure. Practicing these scenarios feels like gaining almost a year of real industry experience.",
    rating: 5,
  },
  {
    name: "Sarita Yadav",
    role: "Fabric Trainee",
    message:
      "The Microsoft Fabric training provided by Nitya Cloud Tech was very informative and well structured. Core concepts like Lakehouse, OneLake, Pipelines, and Data Warehousing were explained clearly with practical implementation.",
    rating: 5,
  },
  {
    name: "Neha Baviskar",
    role: "Student",
    message:
      "Hands-on sessions helped me understand real-time scenarios and error handling. This training significantly improved my confidence in data engineering concepts.",
    rating: 5,
  },
  {
    name: "JB Lews",
    role: "Course Participant",
    message:
      "The training delivery was good. Slowing down slightly during navigation would help students follow better. Overall, a very valuable learning experience.",
    rating: 4,
  },
  {
    name: "Pratik Sonawane",
    role: "Beginner in Azure & Fabric",
    message:
      "The project-based sessions were extremely useful for someone with limited practical exposure. It’s a great starting point for anyone beginning their journey in Microsoft Fabric.",
    rating: 5,
  },
  {
    name: "Harpreet Singh",
    role: "Aspiring Data Engineer",
    message:
      "This session was an eye-opener. It clearly showed the gap between theoretical content and real industry work. Looking forward to the full course.",
    rating: 5,
  },
  {
    name: "Sonal Telange",
    role: "Student",
    message:
      "The curriculum is in-depth and highly practical. The step-by-step project implementation is something you don’t easily find on other platforms.",
    rating: 5,
  },
  {
    name: "Mohan Chaturvedi",
    role: "Fabric Trainee",
    message:
      "Unlike typical courses, this training focuses on real-world use cases. It helped me understand Fabric end-to-end and improved my confidence in data integration and visualization.",
    rating: 5,
  },
  {
    name: "Manvi Sonar ",
    role: "Professional",
    message:
      "The hands-on training and continuous support make this program stand out. Access to practice environments after sessions is extremely helpful.",
    rating: 5,
  },
  {
    name: "Rajit Soni",
    role: "Working Professional",
    message:
      "The sessions provide deep insights into industry practices. The way real-world scenarios are explained makes it very different from typical online content.",
    rating: 4,
  },
  {
    name: "Joe",
    role: "Fabric Learner",
    message:
      "The trainer takes time to explain concepts clearly and ensures hands-on practice after each session. This makes learning very effective and practical.",
    rating: 5,
  },
  {
    name: "Muskan Shaikh",
    role: "New Learner",
    message:
      "The demo session itself was very impressive. Concepts like Lakehouse, Data Warehousing, and Pipelines were introduced in a very simple and understandable way.",
    rating: 5,
  },
],
};
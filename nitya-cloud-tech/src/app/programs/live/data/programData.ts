export type Program = {
  title: string;
  duration: string;
  description: string;
  heroGradient: string;
  pdf: string;
  overview: string;
  type: "live";
  whatsappLink: string;

  highlights: {
    title: string;
    desc: string;
  }[];

  curriculum: {
    phase: string;
    topics: string[];
  }[];

  internship: string[];

  careerSupport: string[];

  outcomes: string[];

  fee: {
    original: string;
    discounted: string;
    amount: number;
  };
};

export const programs: Record<string, Program> = {

  // =====================================================
  // MICROSOFT FABRIC DATA ENGINEER
  // =====================================================
  "microsoft-fabric-data-engineer": {
    title: "Microsoft Fabric Data Engineer Program",
    duration: "6 Weeks Enterprise Training",
    heroGradient: "from-indigo-900 to-blue-900",
    description:
      "Learn Microsoft Fabric, Spark, OneLake, Lakehouse architecture, and cloud data pipelines through practical projects.",
    pdf: "/pdfs/data-engineer.pdf",
    overview:
      "An enterprise-focused Data Engineering program covering Microsoft Fabric, Spark processing, Lakehouse modeling and scalable cloud data architecture for modern analytics systems.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/JLfRtvLEyMc7mP68arR9FU",
    highlights: [
      {
        title: "Fabric & OneLake Architecture",
        desc: "Master Microsoft Fabric ecosystem and enterprise data workflows.",
      },
      {
        title: "Spark & Pipeline Engineering",
        desc: "Build scalable PySpark pipelines and transformations.",
      },
      {
        title: "Enterprise Capstone",
        desc: "Implement Bronze-Silver-Gold architecture with optimization.",
      },
    ],
    curriculum: [
      {
        phase: "Fabric Foundations",
        topics: [
          "Fabric architecture overview",
          "Workspace & security",
          "Capacity management",
          "OneLake fundamentals",
        ],
      },
      {
        phase: "Data Ingestion & Lakehouse",
        topics: [
          "Dataflows Gen2",
          "Fabric pipelines",
          "Delta tables",
          "Incremental loading",
        ],
      },
      {
        phase: "Spark & Transformation",
        topics: [
          "Spark notebooks",
          "Joins & aggregations",
          "Window functions",
          "SCD Type 1 & 2",
        ],
      },
      {
        phase: "Warehouse & Monitoring",
        topics: [
          "Fact & dimension modeling",
          "SQL endpoint usage",
          "Monitoring pipelines",
          "Cost optimization",
        ],
      },
      {
        phase: "Enterprise Project",
        topics: [
          "Bronze-Silver-Gold architecture",
          "Performance tuning",
          "End-to-end business implementation",
        ],
      },
    ],
    internship: [
      "Enterprise cloud data project",
      "Real-time pipeline implementation",
      "Internship certification",
    ],
    careerSupport: [
      "Azure/Fabric interview preparation",
      "Mock technical sessions",
      "Resume & LinkedIn optimization",
      "Placement assistance support",
    ],
    outcomes: [
      "Data Engineer",
      "Azure Data Engineer",
      "Cloud Data Engineer",
      "BI Data Engineer",
    ],
    fee: {
      original: "₹20,500",
      discounted: "₹20000",
      amount: 20000,
    },
  },
  // =====================================================
  // DATA ANALYST
  // =====================================================
  "data-analyst": {
    title: "Data Analyst & Business Intelligence Program",
    duration: "45 Days Live Instructor-Led Intensive Program",
    heroGradient: "from-blue-950 to-indigo-900",
    description:
      "Learn SQL, Data Warehousing, ETL, and Power BI through practical analytics and reporting projects.",
    pdf: "/pdfs/data-analyst.pdf",
    overview:
      "A structured, industry-oriented Data Analyst program designed to build strong expertise in SQL, Data Warehousing, ETL processes and Business Intelligence. Focused on real-world datasets, reporting automation and practical analytics implementation aligned with modern industry standards.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/IbBQDsvlbhS4k5hhlbp1IH",
    highlights: [
      {
        title: "Industry-Relevant Curriculum",
        desc: "Designed around real enterprise reporting and analytics workflows.",
      },
      {
        title: "Hands-On BI Projects",
        desc: "Build interactive dashboards and reporting systems using real datasets.",
      },
      {
        title: "Internship & Placement Support",
        desc: "Structured internship, portfolio building and guided placement preparation.",
      },
    ],
    curriculum: [
      {
        phase: "Database & Data Foundations",
        topics: [
          "Relational database architecture",
          "Primary & foreign keys",
          "Data normalization concepts",
          "Understanding OLTP systems",
        ],
      },
      {
        phase: "SQL – Core to Advanced",
        topics: [
          "CRUD operations & filtering",
          "Joins (Inner, Left, Right, Full)",
          "Subqueries & CTEs",
          "Window functions & aggregations",
          "Indexing & query optimization",
        ],
      },
      {
        phase: "Data Warehousing & ETL",
        topics: [
          "OLTP vs OLAP systems",
          "Star & Snowflake schema",
          "Fact & dimension modeling",
          "ETL processes (Extract, Transform, Load)",
          "Incremental vs full loading strategies",
        ],
      },
      {
        phase: "Power BI & Business Intelligence",
        topics: [
          "Data modeling in Power BI",
          "DAX fundamentals",
          "Interactive dashboard creation",
          "Publishing & sharing reports",
          "Business reporting case study project",
        ],
      },
      {
        phase: "Capstone & Portfolio Development",
        topics: [
          "End-to-end analytics project",
          "Real-world business dataset",
          "Performance optimization techniques",
          "Presentation & stakeholder reporting",
        ],
      },
    ],
    internship: [
      "Structured virtual internship program",
      "Mini project & major capstone implementation",
      "Real-world reporting case study",
      "Internship completion certification",
    ],
    careerSupport: [
      "Professional resume building session",
      "LinkedIn profile optimization",
      "Technical mock interviews",
      "HR & communication training",
      "Portfolio review guidance",
      "Placement assistance support",
    ],
    outcomes: [
      "Data Analyst",
      "Business Intelligence Analyst",
      "SQL Developer",
      "Power BI Developer",
      "MIS Executive",
      "Junior Data Engineer",
    ],
    fee: {
      original: "₹10,000",
      discounted: "₹5000",
      amount: 5000,
    },
  },
  // =====================================================
  // DATABRICKS SOLUTION ARCHITECT
  // =====================================================
  "databricks-architect": {
    title: "Databricks Solution Architect Training",
    duration: "6 Weeks Enterprise Solution Architect Training",
    heroGradient: "from-emerald-900 to-sky-900",
    description:
      "Master enterprise Databricks architecture, Lakehouse implementation, Delta Lake optimization, Unity Catalog, Spark tuning, CI/CD, and real-world solution architecture through hands-on projects.",
    pdf: "/pdfs/databricks.pdf",
    overview:
      "An advanced enterprise-focused Databricks Solution Architect program designed for professionals who want to design scalable Lakehouse architectures, optimize Spark workloads, implement governance, build enterprise data pipelines, and prepare for Solution Architect interviews.",

    type: "live",

    whatsappLink: "https://chat.whatsapp.com/BxDwkLwGucTKPAEvcMZ3Vt",

    highlights: [
      {
        title: "Enterprise Lakehouse Architecture",
        desc: "Design scalable Databricks architectures following enterprise best practices.",
      },
      {
        title: "Performance Optimization",
        desc: "Master Delta Lake optimization, Spark tuning, and large-scale workload optimization.",
      },
      {
        title: "Real Enterprise Projects",
        desc: "Implement complete end-to-end enterprise architecture with CI/CD and governance.",
      },
    ],

    curriculum: [
      {
        phase: "Databricks Foundations",
        topics: [
          "Databricks Architecture Fundamentals",
          "Workspace Components",
          "Clusters & Compute",
          "Databricks SQL",
          "Enterprise Architecture Overview",
        ],
      },
      {
        phase: "Lakehouse Architecture",
        topics: [
          "Lakehouse Architecture",
          "Medallion Architecture",
          "Bronze, Silver & Gold Layers",
          "Data Lifecycle Management",
          "Enterprise Data Flow",
        ],
      },
      {
        phase: "Governance & Enterprise Setup",
        topics: [
          "Unity Catalog",
          "Multi-Workspace Architecture (Dev, QA, Prod)",
          "Role-Based Access Control",
          "Security & Governance",
          "Data Lineage",
        ],
      },
      {
        phase: "Data Engineering & Optimization",
        topics: [
          "Batch Data Pipelines",
          "Streaming Pipelines",
          "Delta Lake",
          "Performance Optimization",
          "Spark Performance Tuning",
          "Broadcast Join",
          "Partitioning",
          "Caching",
          "Adaptive Query Execution (AQE)",
        ],
      },
      {
        phase: "Advanced Optimization",
        topics: [
          "Data Skew Optimization",
          "Salting Technique",
          "Skew Join Handling",
          "Repartition vs Coalesce",
          "Cost Optimization",
          "Monitoring & Troubleshooting",
        ],
      },
      {
        phase: "DevOps & Enterprise Project",
        topics: [
          "CI/CD Integration",
          "Git Integration",
          "Real-Time Enterprise Architecture Scenarios",
          "End-to-End Capstone Project",
          "Solution Architect Interview Preparation",
        ],
      },
    ],

    internship: [
      "Enterprise Databricks implementation project",
      "Lakehouse architecture deployment",
      "Performance optimization case study",
      "Industry-ready capstone project certificate",
    ],

    careerSupport: [
      "Solution Architect interview preparation",
      "Resume & LinkedIn optimization",
      "Mock technical interviews",
      "Architecture discussion sessions",
      "Placement assistance support",
    ],

    outcomes: [
      "Databricks Solution Architect",
      "Senior Data Engineer",
      "Azure Databricks Engineer",
      "Big Data Engineer",
      "Cloud Data Architect",
      "Data Platform Engineer",
    ],

    fee: {
      original: "₹25,000",
      discounted: "₹30,000",
      amount: 30000,
    },
  },
  // =====================================================
  // AI / ML
  // =====================================================
  "ai-ml-course": {
    title: "Artificial Intelligence & Machine Learning Program",
    duration: "16 Weeks Live Instructor-Led Advanced Program",
    heroGradient: "from-purple-900 to-indigo-900",
    description:
      "Learn Python, machine learning, deep learning, NLP, Generative AI, and model deployment with hands-on projects.",
    pdf: "/pdfs/ai-ml.pdf",
    overview:
      "A comprehensive AI & Machine Learning program focused on building strong foundations in statistics, ML algorithms, deep learning architectures and modern Generative AI. Includes real-world model development and deployment practices.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/IeDezF8asFr4FO8Yek60VZ",
    highlights: [
      {
        title: "Advanced ML & Deep Learning",
        desc: "Master supervised, unsupervised learning and neural networks.",
      },
      {
        title: "Generative AI & LLMs",
        desc: "Understand Transformers, BERT, GPT and modern AI systems.",
      },
      {
        title: "Deployment Ready",
        desc: "Deploy ML models using Flask APIs and production workflows.",
      },
    ],
    curriculum: [
      {
        phase: "Python & Data Foundations",
        topics: [
          "Advanced Python programming",
          "NumPy & Pandas",
          "SQL for ML",
          "OOPS & modular development",
        ],
      },
      {
        phase: "Statistics & Machine Learning",
        topics: [
          "Regression & classification",
          "Clustering & PCA",
          "Model evaluation & cross validation",
          "Hyperparameter tuning",
        ],
      },
      {
        phase: "Deep Learning",
        topics: [
          "ANN & Backpropagation",
          "CNN for image processing",
          "RNN, LSTM & sequential modeling",
          "TensorFlow implementation",
        ],
      },
      {
        phase: "NLP, CV & Generative AI",
        topics: [
          "Text preprocessing & embeddings",
          "Transformers & LLM architecture",
          "GANs & generative models",
          "Fine-tuning pretrained models",
        ],
      },
      {
        phase: "Deployment & Capstone",
        topics: [
          "Flask API development",
          "End-to-end ML pipeline",
          "Production optimization",
          "Industry AI capstone project",
        ],
      },
    ],
    internship: [
      "Advanced AI capstone project",
      "Portfolio-ready ML implementations",
      "Internship certification",
    ],
    careerSupport: [
      "Technical resume optimization",
      "Mock ML system design interviews",
      "Portfolio branding guidance",
      "Placement assistance support",
    ],
    outcomes: [
      "Machine Learning Engineer",
      "AI Engineer",
      "NLP Engineer",
      "Computer Vision Engineer",
      "Generative AI Developer",
    ],
    fee: {
      original: "₹15,999",
      discounted: "₹12,999",
      amount: 12999,
    },
  },

  // =====================================================
  // DATA SCIENCE
  // =====================================================
  "data-science": {
    title: "Data Science & Business Analytics Program",
    duration: "12 Weeks Live Instructor-Led Program",
    heroGradient: "from-blue-900 to-cyan-800",
    description:
      "Build skills in statistics, machine learning, business analytics, and data visualization using real-world case studies.",
    pdf: "/pdfs/data-science.pdf",
    overview:
      "A structured Data Science program focused on analytics, statistical modeling and business problem-solving using real-world case studies and predictive modeling techniques.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/DgAQeJJIi9ZIsntNpLAMmW",
    highlights: [
      {
        title: "Strong Statistical Foundation",
        desc: "Build expertise in probability and hypothesis testing.",
      },
      {
        title: "Business Case Studies",
        desc: "Apply ML techniques to real business scenarios.",
      },
      {
        title: "Capstone Implementation",
        desc: "End-to-end data science project experience.",
      },
    ],
    curriculum: [
      {
        phase: "Data Handling & EDA",
        topics: [
          "Python for data science",
          "Exploratory Data Analysis",
          "Data cleaning techniques",
          "Feature engineering basics",
        ],
      },
      {
        phase: "Statistics & Modeling",
        topics: [
          "Regression analysis",
          "Hypothesis testing",
          "Time series basics",
          "Model assumptions & validation",
        ],
      },
      {
        phase: "Machine Learning",
        topics: [
          "Decision Trees & Random Forest",
          "Classification & regression models",
          "Clustering techniques",
          "Model evaluation metrics",
        ],
      },
      {
        phase: "Visualization & Capstone",
        topics: [
          "Data storytelling",
          "Dashboard creation",
          "Business reporting case study",
          "Final capstone presentation",
        ],
      },
    ],
    internship: [
      "Business analytics capstone project",
      "Industry case study implementation",
      "Internship certification",
    ],
    careerSupport: [
      "Resume building support",
      "Mock interviews",
      "Career mentoring sessions",
      "Placement assistance support",
    ],
    outcomes: [
      "Data Scientist",
      "Business Analyst",
      "Analytics Consultant",
      "Junior ML Engineer",
    ],
    fee: {
      original: "₹15,999",
      discounted: "₹9,999",
      amount: 9999,
    },
  },

  // =====================================================
  // MICROSOFT FABRIC & DATABRICKS COMBO
  // =====================================================
  "fabric-databricks-combo": {
    title: "Microsoft Fabric & Databricks Combo Program",
    duration: "12 Weeks Enterprise Combo Training",
    heroGradient: "from-blue-950 via-indigo-900 to-emerald-900",
    description:
      "Master both Microsoft Fabric and Databricks Lakehouse architectures, Spark optimization, Unity Catalog, OneLake, CI/CD, and end-to-end cloud data engineering in one combo.",
    pdf: "/pdfs/combo.pdf",
    overview:
      "A complete dual-platform enterprise program combining Microsoft Fabric Data Engineering and Databricks Solution Architect training. Designed for learners who want end-to-end mastery across OneLake, Lakehouse, Delta Lake, Spark tuning, Unity Catalog, and production pipelines.",
    type: "live",
    whatsappLink:
      "https://chat.whatsapp.com/D6yqXdY7e2w4YYoxpEZZxQ",
    highlights: [
      {
        title: "Dual Enterprise Platforms",
        desc: "Master both Microsoft Fabric (OneLake, Dataflows Gen2) and Databricks Lakehouse.",
      },
      {
        title: "Spark & Delta Optimization",
        desc: "Deep-dive into PySpark tuning, AQE, Delta Lake, and Unity Catalog governance.",
      },
      {
        title: "End-to-End Combo Capstones",
        desc: "Deliver production-grade Bronze-Silver-Gold pipelines with CI/CD.",
      },
    ],
    curriculum: [
      {
        phase: "Microsoft Fabric & OneLake",
        topics: [
          "Fabric architecture, workspaces & OneLake",
          "Dataflows Gen2 & Fabric pipelines",
          "Delta tables & incremental loading",
          "Fact & dimension modeling with SQL endpoints",
        ],
      },
      {
        phase: "Databricks & Lakehouse Architecture",
        topics: [
          "Databricks workspaces, clusters & Databricks SQL",
          "Medallion architecture (Bronze, Silver, Gold)",
          "Unity Catalog & role-based governance",
          "Multi-workspace Dev, QA & Prod setup",
        ],
      },
      {
        phase: "Spark Optimization & Enterprise DevOps",
        topics: [
          "Spark performance tuning, caching & AQE",
          "Broadcast joins, partitioning & data skew handling",
          "CI/CD & Git integration",
          "End-to-end enterprise capstone & interview prep",
        ],
      },
    ],
    internship: [
      "Dual-platform Fabric & Databricks enterprise project",
      "Real-time & batch pipeline implementation",
      "Performance optimization case study",
      "Combo internship certification",
    ],
    careerSupport: [
      "Data Engineer & Solution Architect interview prep",
      "Mock technical & architecture sessions",
      "Resume & LinkedIn optimization",
      "Placement assistance support",
    ],
    outcomes: [
      "Microsoft Fabric Data Engineer",
      "Databricks Solution Architect",
      "Azure Data Engineer",
      "Cloud Data Architect",
      "Senior Data Engineer",
    ],
    fee: {
      original: "₹50,000",
      discounted: "₹45,000",
      amount: 45000,
    },
  },

  // =====================================================
  // SNOWFLAKE CLOUD DATA ENGINEER
  // =====================================================
  "snowflake-data-engineer": {
    title: "Snowflake Cloud Data Engineer Program",
    duration: "8 Weeks Live Enterprise Training",
    heroGradient: "from-cyan-950 via-sky-900 to-blue-900",
    description:
      "Master modern Snowflake data architecture, multi-cluster warehouses, Snowpipe, Streams & Tasks, Dynamic Tables, Snowpark Python, and production dbt modeling.",
    pdf: "/pdfs/snowflake-data-engineer.pdf",
    overview:
      "An enterprise-focused training program designed to build deep expertise in Snowflake's modern cloud data warehouse architecture. Master multi-cluster virtual warehouses, continuous data ingestion with Snowpipe, Change Data Capture (CDC) via Streams & Tasks, declarative Dynamic Tables, Snowpark Python, dbt integration, and performance optimization aligned with SnowPro certifications.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/FZsZ1hB20iy4JD0Nz6HIAU",
    highlights: [
      {
        title: "Multi-Cluster Shared Architecture",
        desc: "Master decoupled storage, virtual compute sizing, auto-scaling, and resource monitor governance.",
      },
      {
        title: "Continuous Automated Ingestion",
        desc: "Build automated streaming and bulk loading pipelines using Snowpipe, S3 external stages, and REST APIs.",
      },
      {
        title: "CDC, Streams & Dynamic Tables",
        desc: "Implement automated Change Data Capture (CDC) and declarative data pipeline modeling.",
      },
      {
        title: "Snowpark Python & Modern dbt",
        desc: "Develop scalable Snowpark Python DataFrames, UDFs, stored procedures, and modular dbt transformations.",
      },
    ],
    curriculum: [
      {
        phase: "Snowflake Core & Multi-Cluster Architecture",
        topics: [
          "Storage, Compute, and Cloud Services decoupled layers",
          "Virtual Warehouses, Multi-cluster auto-scaling & Economy policies",
          "Resource Monitors, credit quotas, and cost optimization",
          "Snowsight UI, SnowSQL CLI, and Worksheets workflow",
          "RBAC: ACCOUNTADMIN, SYSADMIN, SECURITYADMIN & custom roles",
        ],
      },
      {
        phase: "Advanced Ingestion, Stages & Snowpipe",
        topics: [
          "Internal & External Stages (Amazon S3, Azure ADLS Gen2, GCS)",
          "Bulk loading with COPY INTO, file formats, and ON_ERROR handling",
          "Continuous automated ingestion using Snowpipe & SQS event notifications",
          "Semi-structured data: VARIANT, OBJECT, ARRAY, and LATERAL FLATTEN",
          "Data unloading to cloud object storage with compression",
        ],
      },
      {
        phase: "CDC, Streams, Tasks & Dynamic Tables",
        topics: [
          "Change Data Capture with standard & append-only Streams",
          "Automated pipeline scheduling with Tasks & DAG dependencies",
          "Dynamic Tables: Declarative modeling, TARGET_LAG, and automatic DAG refreshes",
          "Implementing Slowly Changing Dimensions (SCD Type 1 & Type 2)",
          "Stored procedures & UDFs in SQL and Python",
        ],
      },
      {
        phase: "Snowpark Python & dbt Modeling",
        topics: [
          "Snowpark Python API: DataFrames, lazy execution, and serverless compute",
          "Python UDFs, Vectorized UDTFs, and Stored Procedures with Anaconda packages",
          "dbt (data build tool) integration: models, seeds, snapshots, and tests",
          "Managing incremental models and automated data documentation",
        ],
      },
      {
        phase: "Performance Tuning & Governance",
        topics: [
          "Micro-partitioning, Clustering Keys, and Automatic Clustering",
          "Search Optimization Service (SOS) and Query Acceleration (QAS)",
          "Query Profile analysis: Spilling detection, join explosions, and pruning",
          "Time Travel (up to 90 days), UNDROP, and Zero-Copy Cloning",
          "Dynamic Data Masking, Row-Level Access Policies & Secure Sharing",
        ],
      },
      {
        phase: "Enterprise Capstones & Production CI/CD",
        topics: [
          "Database change management with Schemachange and Liquibase",
          "Automated CI/CD deployments using GitHub Actions",
          "End-to-end Medallion Lakehouse capstone project",
          "SnowPro Core (COE-C02) & Advanced Data Engineer interview preparation",
        ],
      },
    ],
    internship: [
      "Enterprise Snowflake Medallion Lakehouse implementation",
      "Real-time financial CDC pipeline with Streams & Tasks",
      "Production-grade dbt analytics engineering project",
      "Snowflake Data Engineer internship certification",
    ],
    careerSupport: [
      "SnowPro Core & Advanced technical interview preparation",
      "System design and query optimization drills",
      "ATS-friendly resume and LinkedIn profile crafting",
      "Dedicated placement assistance and hiring partner referrals",
    ],
    outcomes: [
      "Snowflake Data Engineer",
      "Cloud Data Warehouse Engineer",
      "Analytics Engineer",
      "Snowpark Developer",
      "Modern Data Platform Architect",
    ],
    fee: {
      original: "₹25,000",
      discounted: "₹20,000",
      amount: 20000,
    },
  },

  // =====================================================
  // AWS CLOUD DATA ENGINEER
  // =====================================================
  "aws-data-engineer": {
    title: "AWS Cloud Data Engineer Program",
    duration: "10 Weeks Live Enterprise Program",
    heroGradient: "from-amber-950 via-orange-900 to-slate-900",
    description:
      "Master enterprise cloud data engineering on AWS: Kinesis streaming, AWS Glue PySpark, EMR big data processing, Redshift Lakehouse, Airflow (MWAA), and Lake Formation.",
    pdf: "/pdfs/aws-data-engineer.pdf",
    overview:
      "A comprehensive, production-focused enterprise data engineering program covering the complete AWS data ecosystem. Learn real-time streaming with Amazon Kinesis, serverless ETL with AWS Glue & PySpark, large-scale distributed computing on Amazon EMR, cloud data warehousing with Amazon Redshift & Spectrum, pipeline orchestration with Apache Airflow (MWAA), and centralized data governance with AWS Lake Formation.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/LWt4APG0Mxs4h8NnkbL1hU",
    highlights: [
      {
        title: "Real-Time Streaming at Scale",
        desc: "Ingest and process real-time events using Amazon Kinesis Data Streams, Firehose, and MSK (Managed Kafka).",
      },
      {
        title: "Serverless ETL with AWS Glue",
        desc: "Build scalable PySpark DynamicFrames, Glue Data Catalog, partition projection, and stateful Job Bookmarks.",
      },
      {
        title: "Enterprise Redshift Lakehouse",
        desc: "Design high-performance Redshift data warehouses, Spectrum external tables, and Concurrency Scaling.",
      },
      {
        title: "Orchestration & Lake Formation",
        desc: "Orchestrate DAGs using Amazon MWAA (Airflow) and govern Lakehouse assets with AWS Lake Formation.",
      },
    ],
    curriculum: [
      {
        phase: "AWS Core Cloud & Data Lake Foundations",
        topics: [
          "AWS Global Infrastructure & IAM for Data Engineering (Policies, Roles, Least Privilege)",
          "Amazon VPC for Data: Private subnets, NAT Gateways, and S3 VPC Endpoints",
          "Amazon S3 Deep Dive: Storage tiers, lifecycle policies, and partitioning strategies",
          "S3 Security: SSE-KMS, Bucket Policies, Object Locking, and Access Points",
        ],
      },
      {
        phase: "Real-Time Streaming & Ingestion",
        topics: [
          "Streaming ingestion with Amazon Kinesis Data Streams & Firehose",
          "Managed Streaming for Apache Kafka (Amazon MSK) broker architecture",
          "Database migration and CDC using AWS DMS (Database Migration Service)",
          "Serverless event-driven processing with AWS Lambda, EventBridge, and SQS",
        ],
      },
      {
        phase: "Serverless ETL & PySpark with AWS Glue",
        topics: [
          "AWS Glue Data Catalog: Crawlers, databases, partition projection, schema evolution",
          "Glue ETL Jobs: PySpark DynamicFrames vs DataFrames, transforms, and join hints",
          "Glue Job Bookmarks: Stateful incremental processing of massive datasets",
          "Glue DataBrew for automated profiling, cleansing, and validation rules",
        ],
      },
      {
        phase: "Big Data Processing with Amazon EMR",
        topics: [
          "Amazon EMR Architecture: Master, Core, Task nodes, and Spot Instance cost saving",
          "Running distributed Apache Spark, Hive, and Trino/Presto on EMR",
          "EMR Serverless vs EMR on EC2: Auto-scaling without infrastructure management",
          "Spark memory tuning, shuffle partition optimization, and AQE on AWS",
        ],
      },
      {
        phase: "Enterprise Lakehouse with Amazon Redshift",
        topics: [
          "Amazon Redshift Architecture: Leader Node, Compute Nodes, and RMS storage",
          "Data distribution styles (KEY, EVEN, ALL, AUTO) and Sort Keys",
          "Amazon Redshift Serverless: Workgroups, usage limits, and auto-scaling",
          "Redshift Spectrum: Querying exabytes directly in S3 Lakehouses without loading",
          "Workload Management (WLM / Auto WLM) and query performance tuning",
        ],
      },
      {
        phase: "Orchestration (Airflow/MWAA) & Lake Formation",
        topics: [
          "Pipeline orchestration with Amazon Managed Workflows for Apache Airflow (MWAA)",
          "Authoring production Airflow DAGs: Operators, Sensors, Hooks, XComs, Task Groups",
          "Data Governance with AWS Lake Formation: Centralized row/column access control",
          "Monitoring and observability with Amazon CloudWatch metrics, alarms, and SNS",
        ],
      },
      {
        phase: "Terraform IaC, CI/CD & Exam Preparation",
        topics: [
          "Infrastructure as Code (IaC) with Terraform and AWS CloudFormation",
          "Automated pipeline testing and deployment with GitHub Actions CI/CD",
          "AWS Certified Data Engineer – Associate (DEA-C01) exam roadmap and sample questions",
          "Technical architecture whiteboarding and enterprise system design interviews",
        ],
      },
    ],
    internship: [
      "Enterprise Retail Omnichannel Lakehouse on AWS",
      "Real-time IoT streaming pipeline with Kinesis and Apache Iceberg",
      "Automated MWAA Airflow orchestration project",
      "AWS Data Engineer internship completion certification",
    ],
    careerSupport: [
      "AWS DEA-C01 certification prep and scenario questions",
      "Live 1-on-1 architecture design interview drills",
      "Tech resume review and GitHub portfolio showcase",
      "Dedicated placement assistance and recruiter referrals",
    ],
    outcomes: [
      "AWS Data Engineer",
      "Cloud Big Data Engineer",
      "AWS Analytics Specialist",
      "ETL Pipeline Architect",
      "Cloud Data Solutions Architect",
    ],
    fee: {
      original: "₹30,000",
      discounted: "₹25,000",
      amount: 25000,
    },
  },

  // =====================================================
  // AGENTIC AI
  // =====================================================
  "agentic-ai": {
    title: "Agentic AI & Multi-Agent Systems Program",
    duration: "8 Weeks Live Enterprise Program",
    heroGradient: "from-purple-950 via-violet-900 to-slate-900",
    description:
      "Build autonomous LLM agents, multi-agent swarms with CrewAI, stateful workflows with LangGraph, custom Model Context Protocol (MCP) servers, and production-grade Agentic AI systems.",
    pdf: "/pdfs/agentic-ai.pdf",
    overview:
      "A frontier-level, highly practical live training program focused on autonomous Agentic AI architectures. Go far beyond basic prompting and naive RAG by mastering cognitive reasoning loops (ReAct, Plan-and-Solve), stateful cyclical graph workflows with LangGraph, collaborative role-playing agent swarms with CrewAI, custom Model Context Protocol (MCP) server development, agent evaluation, security guardrails, and enterprise production LLMOps.",
    type: "live",
    whatsappLink: "https://chat.whatsapp.com/JNtLgikOIHhCN87ux1GuWV",
    highlights: [
      {
        title: "Cognitive Agent Architectures",
        desc: "Master perception, reasoning, planning, dynamic tool calling, reflection, and long-term memory systems.",
      },
      {
        title: "LangGraph Stateful Orchestration",
        desc: "Build cyclical StateGraphs, human-in-the-loop approvals, persistent checkpointers, and resilient workflows.",
      },
      {
        title: "Model Context Protocol (MCP)",
        desc: "Build custom MCP clients and servers connecting AI agents securely to enterprise databases, tools, and APIs.",
      },
      {
        title: "Multi-Agent Swarms with CrewAI",
        desc: "Design hierarchical supervisor patterns, collaborative multi-agent teams, and delegated workflow execution.",
      },
    ],
    curriculum: [
      {
        phase: "LLM Foundations, Structured Outputs & Tool Calling",
        topics: [
          "LLM architecture internals, tokenization, context windows, and temperature tuning",
          "Enterprise model APIs: OpenAI GPT-4o, Anthropic Claude 3.5 Sonnet, Meta Llama 3, Google Gemini Pro",
          "Structured outputs: Pydantic schemas, JSON mode, and instructor library integration",
          "Function Calling & Tool Calling mechanics: Tool schema definitions and execution loops",
          "System prompt engineering: Few-shot prompting, persona steering, and task guardrails",
        ],
      },
      {
        phase: "Advanced RAG & Dynamic Retrieval for Agents",
        topics: [
          "Semantic chunking, recursive character splitters, and embedding benchmarks",
          "Vector Databases: Qdrant, Pinecone, Chroma, and pgvector embeddings indexing",
          "Hybrid search (Dense + Sparse BM25) and Cross-Encoder Re-Ranking (Cohere)",
          "Query Transformation: Multi-Query, Sub-question decomposition, and HyDE",
          "Agentic RAG: Dynamic routing between multiple vector stores, web search, and SQL databases",
        ],
      },
      {
        phase: "Cognitive Agent Architectures & Reasoning Loops",
        topics: [
          "The Anatomy of an Agent: Perception, Reasoning, Planning, Memory, and Tool Execution",
          "Reasoning paradigms: ReAct (Reason + Act), Plan-and-Solve, Self-Ask, Tree-of-Thoughts (ToT)",
          "Memory systems: Short-term buffer, summary memory, episodic memory, and vector long-term memory",
          "Self-correction and reflection: Automated critique loops, validation retries, and backtracking",
        ],
      },
      {
        phase: "Stateful Agent Workflows with LangGraph",
        topics: [
          "Overcoming linear chains with cyclical graphs, branches, and state machines",
          "LangGraph Core: StateGraph, TypedDict schemas, Nodes, Edges, and Conditional Edges",
          "Human-in-the-Loop (HITL): Execution interrupts, human review/approval, and state edits",
          "Persistence & Checkpointing: MemorySaver, SQLite, and PostgreSQL checkpointers for session continuity",
        ],
      },
      {
        phase: "Multi-Agent Swarms & Model Context Protocol (MCP)",
        topics: [
          "Multi-Agent patterns: Hierarchical Supervisors, Peer-to-Peer, and Swarm consensus",
          "CrewAI framework: Role-playing agents, goals, backstories, tasks, and delegation",
          "Model Context Protocol (MCP) Architecture: Open standard for LLM integrations",
          "Authoring custom MCP Servers in Python & TypeScript exposing private APIs and databases",
          "Sandbox code execution, Playwright browser automation, and computer-use agent architectures",
        ],
      },
      {
        phase: "Evaluation, Guardrails & Production LLMOps",
        topics: [
          "LLM evaluation frameworks: RAGAS, DeepEval, TruLens (Faithfulness, Relevance, Hallucination)",
          "Guardrails & Safety: NeMo Guardrails, Llama Guard, Prompt Injection defense, PII masking",
          "Observability & Tracing: LangSmith, Arize Phoenix, latency tracking, and token cost auditing",
          "Production Serving: FastAPI, Docker containerization, asynchronous streaming SSE, and WebSockets",
          "Portfolio GitHub repository branding and Agentic AI technical interview preparation",
        ],
      },
    ],
    internship: [
      "Autonomous Financial Intelligence & Investment Research Swarm",
      "Enterprise DevOps & Incident Resolution Copilot using LangGraph & MCP",
      "Custom Model Context Protocol (MCP) server development project",
      "Agentic AI Engineer internship completion certification",
    ],
    careerSupport: [
      "Agentic AI and GenAI technical interview preparation",
      "Architecture design whiteboarding and agent system scaling drills",
      "GitHub portfolio enhancement showcasing autonomous agent systems",
      "Dedicated placement support and AI startup/enterprise referrals",
    ],
    outcomes: [
      "Agentic AI Engineer",
      "Generative AI Solutions Architect",
      "LLM Systems Developer",
      "AI Automation Specialist",
      "Autonomous Agents Engineer",
    ],
    fee: {
      original: "₹25,000",
      discounted: "₹20,000",
      amount: 20000,
    },
  },
};
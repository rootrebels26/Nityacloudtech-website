"""Replace all courses in the database with the live and self-paced (recorded) courses
from NityaCloudTech2 (excluding bootcamps/workshops), linking each course's syllabus PDF.
"""
from __future__ import annotations

import sys
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402

from app.core.db import SessionLocal  # noqa: E402
from app.models.catalog import COURSE_LIVE, COURSE_RECORDED, COURSE_WORKSHOP, Course, CourseVideo  # noqa: E402
from app.models.commerce import Enrollment, OrderItem  # noqa: E402

COURSES = [
    # ------------------------------------------------------------------
    # LIVE COURSES (10) from NityaCloudTech2/src/app/programs/live/data/programData.ts
    # ------------------------------------------------------------------
    {
        "type": COURSE_LIVE,
        "slug": "microsoft-fabric-data-engineer",
        "title": "Microsoft Fabric Data Engineer Program",
        "duration_label": "6 Weeks Enterprise Training",
        "short_description": "Learn Microsoft Fabric, Spark, OneLake, Lakehouse architecture, and cloud data pipelines through practical projects.",
        "overview": "An enterprise-focused Data Engineering program covering Microsoft Fabric, Spark processing, Lakehouse modeling and scalable cloud data architecture for modern analytics systems.",
        "price_inr": Decimal("30000.00"),
        "discounted_price_inr": Decimal("25000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/data-engineer.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/JLfRtvLEyMc7mP68arR9FU",
        "highlights_json": [
            {"title": "Fabric & OneLake Architecture", "desc": "Master Microsoft Fabric ecosystem and enterprise data workflows."},
            {"title": "Spark & Pipeline Engineering", "desc": "Build scalable PySpark pipelines and transformations."},
            {"title": "Enterprise Capstone", "desc": "Implement Bronze-Silver-Gold architecture with optimization."},
        ],
        "curriculum_json": [
            {"phase": "Fabric Foundations", "topics": ["Fabric architecture overview", "Workspace & security", "Capacity management", "OneLake fundamentals"]},
            {"phase": "Data Ingestion & Lakehouse", "topics": ["Dataflows Gen2", "Fabric pipelines", "Delta tables", "Incremental loading"]},
            {"phase": "Spark & Transformation", "topics": ["Spark notebooks", "Joins & aggregations", "Window functions", "SCD Type 1 & 2"]},
            {"phase": "Warehouse & Monitoring", "topics": ["Fact & dimension modeling", "SQL endpoint usage", "Monitoring pipelines", "Cost optimization"]},
            {"phase": "Enterprise Project", "topics": ["Bronze-Silver-Gold architecture", "Performance tuning", "End-to-end business implementation"]},
        ],
        "internship_json": ["Enterprise cloud data project", "Real-time pipeline implementation", "Internship certification"],
        "career_support_json": ["Azure/Fabric interview preparation", "Mock technical sessions", "Resume & LinkedIn optimization", "Placement assistance support"],
        "outcomes_json": ["Data Engineer", "Azure Data Engineer", "Cloud Data Engineer", "BI Data Engineer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "data-analyst",
        "title": "Data Analyst & Business Intelligence Program",
        "duration_label": "45 Days Live Instructor-Led Intensive Program",
        "short_description": "Learn SQL, Data Warehousing, ETL, and Power BI through practical analytics and reporting projects.",
        "overview": "A structured, industry-oriented Data Analyst program designed to build strong expertise in SQL, Data Warehousing, ETL processes and Business Intelligence.",
        "price_inr": Decimal("20000.00"),
        "discounted_price_inr": Decimal("15000.00"),
        "thumbnail_path": "/recorded_images/data-analyst.webp",
        "syllabus_path": "syllabi/data-analyst.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/IbBQDsvlbhS4k5hhlbp1IH",
        "highlights_json": [
            {"title": "Industry-Relevant Curriculum", "desc": "Designed around real enterprise reporting and analytics workflows."},
            {"title": "Hands-On BI Projects", "desc": "Build interactive dashboards and reporting systems using real datasets."},
            {"title": "Internship & Placement Support", "desc": "Structured internship, portfolio building and guided placement preparation."},
        ],
        "curriculum_json": [
            {"phase": "Database & Data Foundations", "topics": ["Relational database architecture", "Primary & foreign keys", "Data normalization concepts", "Understanding OLTP systems"]},
            {"phase": "SQL – Core to Advanced", "topics": ["CRUD operations & filtering", "Joins (Inner, Left, Right, Full)", "Subqueries & CTEs", "Window functions & aggregations", "Indexing & query optimization"]},
            {"phase": "Data Warehousing & ETL", "topics": ["OLTP vs OLAP systems", "Star & Snowflake schema", "Fact & dimension modeling", "ETL processes (Extract, Transform, Load)", "Incremental vs full loading strategies"]},
            {"phase": "Power BI & Business Intelligence", "topics": ["Data modeling in Power BI", "DAX fundamentals", "Interactive dashboard creation", "Publishing & sharing reports", "Business reporting case study project"]},
            {"phase": "Capstone & Portfolio Development", "topics": ["End-to-end analytics project", "Real-world business dataset", "Performance optimization techniques", "Presentation & stakeholder reporting"]},
        ],
        "internship_json": ["Structured virtual internship program", "Mini project & major capstone implementation", "Real-world reporting case study", "Internship completion certification"],
        "career_support_json": ["Professional resume building session", "LinkedIn profile optimization", "Technical mock interviews", "HR & communication training", "Portfolio review guidance", "Placement assistance support"],
        "outcomes_json": ["Data Analyst", "Business Intelligence Analyst", "SQL Developer", "Power BI Developer", "MIS Executive", "Junior Data Engineer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "databricks-architect",
        "title": "Databricks Solution Architect Training",
        "duration_label": "6 Weeks Enterprise Solution Architect Training",
        "short_description": "Master enterprise Databricks architecture, Lakehouse implementation, Delta Lake optimization, Unity Catalog, Spark tuning, CI/CD, and real-world solution architecture through hands-on projects.",
        "overview": "An advanced enterprise-focused Databricks Solution Architect program designed for professionals who want to design scalable Lakehouse architectures, optimize Spark workloads, implement governance, build enterprise data pipelines, and prepare for Solution Architect interviews.",
        "price_inr": Decimal("35000.00"),
        "discounted_price_inr": Decimal("30000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/databricks.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/BxDwkLwGucTKPAEvcMZ3Vt",
        "highlights_json": [
            {"title": "Enterprise Lakehouse Architecture", "desc": "Design scalable Databricks architectures following enterprise best practices."},
            {"title": "Performance Optimization", "desc": "Master Delta Lake optimization, Spark tuning, and large-scale workload optimization."},
            {"title": "Real Enterprise Projects", "desc": "Implement complete end-to-end enterprise architecture with CI/CD and governance."},
        ],
        "curriculum_json": [
            {"phase": "Databricks Foundations", "topics": ["Databricks Architecture Fundamentals", "Workspace Components", "Clusters & Compute", "Databricks SQL", "Enterprise Architecture Overview"]},
            {"phase": "Lakehouse Architecture", "topics": ["Lakehouse Architecture", "Medallion Architecture", "Bronze, Silver & Gold Layers", "Data Lifecycle Management", "Enterprise Data Flow"]},
            {"phase": "Governance & Enterprise Setup", "topics": ["Unity Catalog", "Multi-Workspace Architecture (Dev, QA, Prod)", "Role-Based Access Control", "Security & Governance", "Data Lineage"]},
            {"phase": "Data Engineering & Optimization", "topics": ["Batch Data Pipelines", "Streaming Pipelines", "Delta Lake", "Performance Optimization", "Spark Performance Tuning", "Broadcast Join", "Partitioning", "Caching", "Adaptive Query Execution (AQE)"]},
            {"phase": "Advanced Optimization", "topics": ["Data Skew Optimization", "Salting Technique", "Skew Join Handling", "Repartition vs Coalesce", "Cost Optimization", "Monitoring & Troubleshooting"]},
            {"phase": "DevOps & Enterprise Project", "topics": ["CI/CD Integration", "Git Integration", "Real-Time Enterprise Architecture Scenarios", "End-to-End Capstone Project", "Solution Architect Interview Preparation"]},
        ],
        "internship_json": ["Enterprise Databricks implementation project", "Lakehouse architecture deployment", "Performance optimization case study", "Industry-ready capstone project certificate"],
        "career_support_json": ["Solution Architect interview preparation", "Resume & LinkedIn optimization", "Mock technical interviews", "Architecture discussion sessions", "Placement assistance support"],
        "outcomes_json": ["Databricks Solution Architect", "Senior Data Engineer", "Azure Databricks Engineer", "Big Data Engineer", "Cloud Data Architect", "Data Platform Engineer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "ai-ml-course",
        "title": "Artificial Intelligence & Machine Learning Program",
        "duration_label": "16 Weeks Live Instructor-Led Advanced Program",
        "short_description": "Learn Python, machine learning, deep learning, NLP, Generative AI, and model deployment with hands-on projects.",
        "overview": "A comprehensive AI & Machine Learning program focused on building strong foundations in statistics, ML algorithms, deep learning architectures and modern Generative AI.",
        "price_inr": Decimal("15999.00"),
        "discounted_price_inr": Decimal("12999.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/ai-ml.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/IeDezF8asFr4FO8Yek60VZ",
        "highlights_json": [
            {"title": "Advanced ML & Deep Learning", "desc": "Master supervised, unsupervised learning and neural networks."},
            {"title": "Generative AI & LLMs", "desc": "Understand Transformers, BERT, GPT and modern AI systems."},
            {"title": "Deployment Ready", "desc": "Deploy ML models using Flask APIs and production workflows."},
        ],
        "curriculum_json": [
            {"phase": "Python & Data Foundations", "topics": ["Advanced Python programming", "NumPy & Pandas", "SQL for ML", "OOPS & modular development"]},
            {"phase": "Statistics & Machine Learning", "topics": ["Regression & classification", "Clustering & PCA", "Model evaluation & cross validation", "Hyperparameter tuning"]},
            {"phase": "Deep Learning", "topics": ["ANN & Backpropagation", "CNN for image processing", "RNN, LSTM & sequential modeling", "TensorFlow implementation"]},
            {"phase": "NLP, CV & Generative AI", "topics": ["Text preprocessing & embeddings", "Transformers & LLM architecture", "GANs & generative models", "Fine-tuning pretrained models"]},
            {"phase": "Deployment & Capstone", "topics": ["Flask API development", "End-to-end ML pipeline", "Production optimization", "Industry AI capstone project"]},
        ],
        "internship_json": ["Advanced AI capstone project", "Portfolio-ready ML implementations", "Internship certification"],
        "career_support_json": ["Technical resume optimization", "Mock ML system design interviews", "Portfolio branding guidance", "Placement assistance support"],
        "outcomes_json": ["Machine Learning Engineer", "AI Engineer", "NLP Engineer", "Computer Vision Engineer", "Generative AI Developer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "data-science",
        "title": "Data Science & Business Analytics Program",
        "duration_label": "12 Weeks Live Instructor-Led Program",
        "short_description": "Build skills in statistics, machine learning, business analytics, and data visualization using real-world case studies.",
        "overview": "A structured Data Science program focused on analytics, statistical modeling and business problem-solving using real-world case studies and predictive modeling techniques.",
        "price_inr": Decimal("15999.00"),
        "discounted_price_inr": Decimal("9999.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/data-science.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/DgAQeJJIi9ZIsntNpLAMmW",
        "highlights_json": [
            {"title": "Strong Statistical Foundation", "desc": "Build expertise in probability and hypothesis testing."},
            {"title": "Business Case Studies", "desc": "Apply ML techniques to real business scenarios."},
            {"title": "Capstone Implementation", "desc": "End-to-end data science project experience."},
        ],
        "curriculum_json": [
            {"phase": "Data Handling & EDA", "topics": ["Python for data science", "Exploratory Data Analysis", "Data cleaning techniques", "Feature engineering basics"]},
            {"phase": "Statistics & Modeling", "topics": ["Regression analysis", "Hypothesis testing", "Time series basics", "Model assumptions & validation"]},
            {"phase": "Machine Learning", "topics": ["Decision Trees & Random Forest", "Classification & regression models", "Clustering techniques", "Model evaluation metrics"]},
            {"phase": "Visualization & Capstone", "topics": ["Data storytelling", "Dashboard creation", "Business reporting case study", "Final capstone presentation"]},
        ],
        "internship_json": ["Business analytics capstone project", "Industry case study implementation", "Internship certification"],
        "career_support_json": ["Resume building support", "Mock interviews", "Career mentoring sessions", "Placement assistance support"],
        "outcomes_json": ["Data Scientist", "Business Analyst", "Analytics Consultant", "Junior ML Engineer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "fabric-databricks-combo",
        "title": "Microsoft Fabric & Databricks Combo Program",
        "duration_label": "12 Weeks Enterprise Combo Training",
        "short_description": "Master both Microsoft Fabric and Databricks Lakehouse architectures, Spark optimization, Unity Catalog, OneLake, CI/CD, and end-to-end cloud data engineering in one combo.",
        "overview": "A complete dual-platform enterprise program combining Microsoft Fabric Data Engineering and Databricks Solution Architect training.",
        "price_inr": Decimal("55000.00"),
        "discounted_price_inr": Decimal("50000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/combo.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/D6yqXdY7e2w4YYoxpEZZxQ",
        "highlights_json": [
            {"title": "Dual Enterprise Platforms", "desc": "Master both Microsoft Fabric (OneLake, Dataflows Gen2) and Databricks Lakehouse."},
            {"title": "Spark & Delta Optimization", "desc": "Deep-dive into PySpark tuning, AQE, Delta Lake, and Unity Catalog governance."},
            {"title": "End-to-End Combo Capstones", "desc": "Deliver production-grade Bronze-Silver-Gold pipelines with CI/CD."},
        ],
        "curriculum_json": [
            {"phase": "Microsoft Fabric & OneLake", "topics": ["Fabric architecture, workspaces & OneLake", "Dataflows Gen2 & Fabric pipelines", "Delta tables & incremental loading", "Fact & dimension modeling with SQL endpoints"]},
            {"phase": "Databricks & Lakehouse Architecture", "topics": ["Databricks workspaces, clusters & Databricks SQL", "Medallion architecture (Bronze, Silver, Gold)", "Unity Catalog & role-based governance", "Multi-workspace Dev, QA & Prod setup"]},
            {"phase": "Spark Optimization & Enterprise DevOps", "topics": ["Spark performance tuning, caching & AQE", "Broadcast joins, partitioning & data skew handling", "CI/CD & Git integration", "End-to-end enterprise capstone & interview prep"]},
        ],
        "internship_json": ["Dual-platform Fabric & Databricks enterprise project", "Real-time & batch pipeline implementation", "Performance optimization case study", "Combo internship certification"],
        "career_support_json": ["Data Engineer & Solution Architect interview prep", "Mock technical & architecture sessions", "Resume & LinkedIn optimization", "Placement assistance support"],
        "outcomes_json": ["Microsoft Fabric Data Engineer", "Databricks Solution Architect", "Azure Data Engineer", "Cloud Data Architect", "Senior Data Engineer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "snowflake-data-engineer",
        "title": "Snowflake Cloud Data Engineer Program",
        "duration_label": "8 Weeks Live Enterprise Training",
        "short_description": "Master modern Snowflake data architecture, multi-cluster warehouses, Snowpipe, Streams & Tasks, Dynamic Tables, Snowpark Python, and production dbt modeling.",
        "overview": "An enterprise-focused training program designed to build deep expertise in Snowflake's modern cloud data warehouse architecture.",
        "price_inr": Decimal("25000.00"),
        "discounted_price_inr": Decimal("20000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/snowflake-data-engineer.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/FZsZ1hB20iy4JD0Nz6HIAU",
        "highlights_json": [
            {"title": "Multi-Cluster Shared Architecture", "desc": "Master decoupled storage, virtual compute sizing, auto-scaling, and resource monitor governance."},
            {"title": "Continuous Automated Ingestion", "desc": "Build automated streaming and bulk loading pipelines using Snowpipe, S3 external stages, and REST APIs."},
            {"title": "CDC, Streams & Dynamic Tables", "desc": "Implement automated Change Data Capture (CDC) and declarative data pipeline modeling."},
            {"title": "Snowpark Python & Modern dbt", "desc": "Develop scalable Snowpark Python DataFrames, UDFs, stored procedures, and modular dbt transformations."},
        ],
        "curriculum_json": [
            {"phase": "Snowflake Core & Multi-Cluster Architecture", "topics": ["Storage, Compute, and Cloud Services decoupled layers", "Virtual Warehouses, Multi-cluster auto-scaling & Economy policies", "Resource Monitors, credit quotas, and cost optimization", "Snowsight UI, SnowSQL CLI, and Worksheets workflow", "RBAC: ACCOUNTADMIN, SYSADMIN, SECURITYADMIN & custom roles"]},
            {"phase": "Advanced Ingestion, Stages & Snowpipe", "topics": ["Internal & External Stages (Amazon S3, Azure ADLS Gen2, GCS)", "Bulk loading with COPY INTO, file formats, and ON_ERROR handling", "Continuous automated ingestion using Snowpipe & SQS event notifications", "Semi-structured data: VARIANT, OBJECT, ARRAY, and LATERAL FLATTEN", "Data unloading to cloud object storage with compression"]},
            {"phase": "CDC, Streams, Tasks & Dynamic Tables", "topics": ["Change Data Capture with standard & append-only Streams", "Automated pipeline scheduling with Tasks & DAG dependencies", "Dynamic Tables: Declarative modeling, TARGET_LAG, and automatic DAG refreshes", "Implementing Slowly Changing Dimensions (SCD Type 1 & Type 2)", "Stored procedures & UDFs in SQL and Python"]},
            {"phase": "Snowpark Python & dbt Modeling", "topics": ["Snowpark Python API: DataFrames, lazy execution, and serverless compute", "Python UDFs, Vectorized UDTFs, and Stored Procedures with Anaconda packages", "dbt (data build tool) integration: models, seeds, snapshots, and tests", "Managing incremental models and automated data documentation"]},
            {"phase": "Performance Tuning & Governance", "topics": ["Micro-partitioning, Clustering Keys, and Automatic Clustering", "Search Optimization Service (SOS) and Query Acceleration (QAS)", "Query Profile analysis: Spilling detection, join explosions, and pruning", "Time Travel (up to 90 days), UNDROP, and Zero-Copy Cloning", "Dynamic Data Masking, Row-Level Access Policies & Secure Sharing"]},
            {"phase": "Enterprise Capstones & Production CI/CD", "topics": ["Database change management with Schemachange and Liquibase", "Automated CI/CD deployments using GitHub Actions", "End-to-end Medallion Lakehouse capstone project", "SnowPro Core (COE-C02) & Advanced Data Engineer interview preparation"]},
        ],
        "internship_json": ["Enterprise Snowflake Medallion Lakehouse implementation", "Real-time financial CDC pipeline with Streams & Tasks", "Production-grade dbt analytics engineering project", "Snowflake Data Engineer internship certification"],
        "career_support_json": ["SnowPro Core & Advanced technical interview preparation", "System design and query optimization drills", "ATS-friendly resume and LinkedIn profile crafting", "Dedicated placement assistance and hiring partner referrals"],
        "outcomes_json": ["Snowflake Data Engineer", "Cloud Data Warehouse Engineer", "Analytics Engineer", "Snowpark Developer", "Modern Data Platform Architect"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "aws-data-engineer",
        "title": "AWS Cloud Data Engineer Program",
        "duration_label": "10 Weeks Live Enterprise Program",
        "short_description": "Master enterprise cloud data engineering on AWS: Kinesis streaming, AWS Glue PySpark, EMR big data processing, Redshift Lakehouse, Airflow (MWAA), and Lake Formation.",
        "overview": "A comprehensive, production-focused enterprise data engineering program covering the complete AWS data ecosystem.",
        "price_inr": Decimal("30000.00"),
        "discounted_price_inr": Decimal("25000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/aws-data-engineer.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/LWt4APG0Mxs4h8NnkbL1hU",
        "highlights_json": [
            {"title": "Real-Time Streaming at Scale", "desc": "Ingest and process real-time events using Amazon Kinesis Data Streams, Firehose, and MSK (Managed Kafka)."},
            {"title": "Serverless ETL with AWS Glue", "desc": "Build scalable PySpark DynamicFrames, Glue Data Catalog, partition projection, and stateful Job Bookmarks."},
            {"title": "Enterprise Redshift Lakehouse", "desc": "Design high-performance Redshift data warehouses, Spectrum external tables, and Concurrency Scaling."},
            {"title": "Orchestration & Lake Formation", "desc": "Orchestrate DAGs using Amazon MWAA (Airflow) and govern Lakehouse assets with AWS Lake Formation."},
        ],
        "curriculum_json": [
            {"phase": "AWS Core Cloud & Data Lake Foundations", "topics": ["AWS Global Infrastructure & IAM for Data Engineering", "Amazon VPC for Data: Private subnets, NAT Gateways, and S3 VPC Endpoints", "Amazon S3 Deep Dive: Storage tiers, lifecycle policies, and partitioning strategies", "S3 Security: SSE-KMS, Bucket Policies, Object Locking, and Access Points"]},
            {"phase": "Real-Time Streaming & Ingestion", "topics": ["Streaming ingestion with Amazon Kinesis Data Streams & Firehose", "Managed Streaming for Apache Kafka (Amazon MSK) broker architecture", "Database migration and CDC using AWS DMS", "Serverless event-driven processing with AWS Lambda, EventBridge, and SQS"]},
            {"phase": "Serverless ETL & PySpark with AWS Glue", "topics": ["AWS Glue Data Catalog: Crawlers, databases, partition projection, schema evolution", "Glue ETL Jobs: PySpark DynamicFrames vs DataFrames, transforms, and join hints", "Glue Job Bookmarks: Stateful incremental processing of massive datasets", "Glue DataBrew for automated profiling, cleansing, and validation rules"]},
            {"phase": "Big Data Processing with Amazon EMR", "topics": ["Amazon EMR Architecture: Master, Core, Task nodes, and Spot Instance cost saving", "Running distributed Apache Spark, Hive, and Trino/Presto on EMR", "EMR Serverless vs EMR on EC2: Auto-scaling without infrastructure management", "Spark memory tuning, shuffle partition optimization, and AQE on AWS"]},
            {"phase": "Enterprise Lakehouse with Amazon Redshift", "topics": ["Amazon Redshift Architecture: Leader Node, Compute Nodes, and RMS storage", "Data distribution styles (KEY, EVEN, ALL, AUTO) and Sort Keys", "Amazon Redshift Serverless: Workgroups, usage limits, and auto-scaling", "Redshift Spectrum: Querying exabytes directly in S3 Lakehouses without loading", "Workload Management (WLM / Auto WLM) and query performance tuning"]},
            {"phase": "Orchestration (Airflow/MWAA) & Lake Formation", "topics": ["Pipeline orchestration with Amazon Managed Workflows for Apache Airflow (MWAA)", "Authoring production Airflow DAGs: Operators, Sensors, Hooks, XComs, Task Groups", "Data Governance with AWS Lake Formation: Centralized row/column access control", "Monitoring and observability with Amazon CloudWatch metrics, alarms, and SNS"]},
            {"phase": "Terraform IaC, CI/CD & Exam Preparation", "topics": ["Infrastructure as Code (IaC) with Terraform and AWS CloudFormation", "Automated pipeline testing and deployment with GitHub Actions CI/CD", "AWS Certified Data Engineer – Associate (DEA-C01) exam roadmap and sample questions", "Technical architecture whiteboarding and enterprise system design interviews"]},
        ],
        "internship_json": ["Enterprise Retail Omnichannel Lakehouse on AWS", "Real-time IoT streaming pipeline with Kinesis and Apache Iceberg", "Automated MWAA Airflow orchestration project", "AWS Data Engineer internship completion certification"],
        "career_support_json": ["AWS DEA-C01 certification prep and scenario questions", "Live 1-on-1 architecture design interview drills", "Tech resume review and GitHub portfolio showcase", "Dedicated placement assistance and recruiter referrals"],
        "outcomes_json": ["AWS Data Engineer", "Cloud Big Data Engineer", "AWS Analytics Specialist", "ETL Pipeline Architect", "Cloud Data Solutions Architect"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "agentic-ai",
        "title": "Agentic AI & Multi-Agent Systems Program",
        "duration_label": "8 Weeks Live Enterprise Program",
        "short_description": "Build autonomous LLM agents, multi-agent swarms with CrewAI, stateful workflows with LangGraph, custom Model Context Protocol (MCP) servers, and production-grade Agentic AI systems.",
        "overview": "A frontier-level, highly practical live training program focused on autonomous Agentic AI architectures.",
        "price_inr": Decimal("25000.00"),
        "discounted_price_inr": Decimal("20000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/agentic-ai.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/JNtLgikOIHhCN87ux1GuWV",
        "highlights_json": [
            {"title": "Cognitive Agent Architectures", "desc": "Master perception, reasoning, planning, dynamic tool calling, reflection, and long-term memory systems."},
            {"title": "LangGraph Stateful Orchestration", "desc": "Build cyclical StateGraphs, human-in-the-loop approvals, persistent checkpointers, and resilient workflows."},
            {"title": "Model Context Protocol (MCP)", "desc": "Build custom MCP clients and servers connecting AI agents securely to enterprise databases, tools, and APIs."},
            {"title": "Multi-Agent Swarms with CrewAI", "desc": "Design hierarchical supervisor patterns, collaborative multi-agent teams, and delegated workflow execution."},
        ],
        "curriculum_json": [
            {"phase": "LLM Foundations, Structured Outputs & Tool Calling", "topics": ["LLM architecture internals, tokenization, context windows, and temperature tuning", "Enterprise model APIs: OpenAI GPT-4o, Anthropic Claude 3.5 Sonnet, Meta Llama 3, Google Gemini Pro", "Structured outputs: Pydantic schemas, JSON mode, and instructor library integration", "Function Calling & Tool Calling mechanics", "System prompt engineering"]},
            {"phase": "Advanced RAG & Dynamic Retrieval for Agents", "topics": ["Semantic chunking, recursive character splitters, and embedding benchmarks", "Vector Databases: Qdrant, Pinecone, Chroma, and pgvector", "Hybrid search (Dense + Sparse BM25) and Cross-Encoder Re-Ranking", "Query Transformation: Multi-Query, Sub-question decomposition, and HyDE", "Agentic RAG: Dynamic routing between vector stores, web search, and SQL"]},
            {"phase": "Cognitive Agent Architectures & Reasoning Loops", "topics": ["The Anatomy of an Agent: Perception, Reasoning, Planning, Memory, Tool Execution", "Reasoning paradigms: ReAct, Plan-and-Solve, Self-Ask, Tree-of-Thoughts", "Memory systems: Short-term, summary, episodic, and vector long-term memory", "Self-correction and reflection"]},
            {"phase": "Stateful Agent Workflows with LangGraph", "topics": ["Cyclical graphs, branches, and state machines", "LangGraph Core: StateGraph, TypedDict schemas, Nodes, Edges, Conditional Edges", "Human-in-the-Loop (HITL): Execution interrupts and approvals", "Persistence & Checkpointing: MemorySaver, SQLite, PostgreSQL"]},
            {"phase": "Multi-Agent Swarms & Model Context Protocol (MCP)", "topics": ["Multi-Agent patterns: Hierarchical Supervisors, Peer-to-Peer, Swarm consensus", "CrewAI framework: Role-playing agents, tasks, delegation", "Model Context Protocol (MCP) Architecture", "Authoring custom MCP Servers in Python & TypeScript", "Sandbox code execution & browser automation"]},
            {"phase": "Evaluation, Guardrails & Production LLMOps", "topics": ["LLM evaluation frameworks: RAGAS, DeepEval, TruLens", "Guardrails & Safety: NeMo Guardrails, Llama Guard, Prompt Injection defense", "Observability & Tracing: LangSmith, Arize Phoenix", "Production Serving: FastAPI, Docker, SSE, WebSockets", "Portfolio GitHub repository branding & interview prep"]},
        ],
        "internship_json": ["Autonomous Financial Intelligence & Investment Research Swarm", "Enterprise DevOps & Incident Resolution Copilot using LangGraph & MCP", "Custom Model Context Protocol (MCP) server development project", "Agentic AI Engineer internship completion certification"],
        "career_support_json": ["Agentic AI and GenAI technical interview preparation", "Architecture design whiteboarding and agent system scaling drills", "GitHub portfolio enhancement showcasing autonomous agent systems", "Dedicated placement support and AI startup/enterprise referrals"],
        "outcomes_json": ["Agentic AI Engineer", "Generative AI Solutions Architect", "LLM Systems Developer", "AI Automation Specialist", "Autonomous Agents Engineer"],
    },
    {
        "type": COURSE_LIVE,
        "slug": "python-for-data-engineer",
        "title": "Python for Data Engineers — Basic to Intermediate",
        "duration_label": "6 Weeks Live Instructor-Led Foundation Track",
        "short_description": "Practical, project-oriented training focused on real-world data engineering use cases—data processing, automation, APIs, file formats, database connectivity, and ETL development.",
        "overview": "Build a strong Python foundation and learn how to use Python for real-world Data Engineering tasks, data processing, automation, and ETL development.",
        "price_inr": Decimal("20000.00"),
        "discounted_price_inr": Decimal("15000.00"),
        "thumbnail_path": "/images/cloudimage.jpg",
        "syllabus_path": "syllabi/python-for-data-engineer-curriculum.pdf",
        "whatsapp_link": "https://chat.whatsapp.com/JLfRtvLEyMc7mP68arR9FU",
        "highlights_json": [
            {"title": "Data Engineering Focused Python", "desc": "Focused on data processing, automation, APIs, file formats, and ETL—not generic programming."},
            {"title": "Real-World ETL Pipelines", "desc": "Build API-to-CSV, SQL Server ETL, JSON-to-Parquet, and incremental loading pipelines."},
            {"title": "Bridge to PySpark & Cloud DE", "desc": "Develop a rock-solid Python foundation to transition smoothly into PySpark and cloud data platforms."},
        ],
        "curriculum_json": [
            {"phase": "Module 1: Python Fundamentals", "topics": ["Introduction to Python and Environment Setup", "Variables and Data Types", "Operators and Expressions", "Conditional Statements", "Loops", "Strings and String Manipulation", "Lists, Tuples, Sets, and Dictionaries", "List and Dictionary Comprehensions"]},
            {"phase": "Module 2: Python Programming Concepts", "topics": ["Functions and Parameters", "Lambda Functions", "Map, Filter and Reduce", "Modules and Packages", "Exception Handling", "File Handling (TXT, CSV, JSON)", "Working with Dates and Times", "Object-Oriented Programming Basics"]},
            {"phase": "Module 3: Python for Data Engineering", "topics": ["Working with CSV and JSON Files", "Reading and Writing Parquet Files", "Data Transformation using Pandas", "Data Cleaning and Handling Missing Values", "Data Filtering, Sorting and Aggregations", "Working with Large Datasets", "Connecting Python with SQL Databases", "Executing SQL Queries using Python"]},
            {"phase": "Module 4: APIs and ETL Development", "topics": ["Understanding REST APIs", "GET and POST Requests", "Working with JSON API Responses", "Authentication and API Headers", "Pagination and API Data Extraction", "Building Python-based ETL Pipelines", "Logging and Exception Handling", "Incremental Data Extraction"]},
            {"phase": "Module 5: Intermediate Python", "topics": ["Iterators and Generators", "Decorators (Introduction)", "Advanced Functions", "Working with OS and File System", "Environment Variables", "Virtual Environments", "Python Performance Optimization", "Multithreading and Multiprocessing Basics"]},
            {"phase": "Module 6: Real-World Projects", "topics": ["API to CSV Pipeline", "Database ETL Pipeline", "JSON to Parquet Pipeline", "Incremental Data Pipeline", "End-to-End Data Engineering Project"]},
        ],
        "internship_json": ["API to CSV REST Extraction Pipeline", "SQL Server to Target Table Python ETL Pipeline", "Nested JSON to Parquet Conversion Pipeline", "End-to-End Incremental Python Data Engineering Capstone"],
        "career_support_json": ["Lifetime access to recorded sessions & Python ETL code repositories", "Project templates and mentor support", "Python & SQL technical interview preparation", "Resume & GitHub portfolio optimization"],
        "outcomes_json": ["Python Data Engineer", "Junior Data Engineer", "ETL Developer", "Data Automation Engineer", "PySpark & Cloud DE Ready"],
    },

    # ------------------------------------------------------------------
    # SELF-PACED / RECORDED COURSES (3) from NityaCloudTech2/src/app/recorded/data/recordedData.ts
    # ------------------------------------------------------------------
    {
        "type": COURSE_RECORDED,
        "slug": "microsoft-fabric",
        "title": "Microsoft Fabric Data Engineering",
        "duration_label": "4 Hours",
        "level": "Intermediate",
        "short_description": "Learn end-to-end data engineering using Microsoft Fabric, Lakehouse, and real-world pipelines.",
        "overview": "This course covers Microsoft Fabric, Lakehouse architecture, pipelines, and real-world enterprise data engineering workflows.",
        "price_inr": Decimal("11000.00"),
        "discounted_price_inr": Decimal("8000.00"),
        "thumbnail_path": "/recorded_images/microsoft-fabric.jpg",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/Gp5U2hCRD8H4oQKIyRMkEZ",
        "curriculum_json": [
            "Introduction to Microsoft Fabric",
            "Lakehouse Architecture",
            "Data Pipelines & ETL",
            "Real-world Project",
        ],
        "videos": [
            {
                "title": "Introduction to Microsoft Fabric",
                "vdocipher_video_id": "8da306b88e1345f8997f8ca06725f832",
            }
        ],
    },
    {
        "type": COURSE_RECORDED,
        "slug": "powerbi",
        "title": "Power BI Dashboard Mastery",
        "duration_label": "5+ Hours",
        "level": "Beginner to Intermediate",
        "short_description": "Build professional dashboards, learn DAX, and create business reports with real datasets.",
        "overview": "Learn Power BI from scratch including data modeling, DAX, and dashboard creation.",
        "price_inr": Decimal("9999.00"),
        "discounted_price_inr": Decimal("7000.00"),
        "thumbnail_path": "/recorded_images/power-bi.webp",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/COOep5ckZQ3CclyEFHSBI5",
        "curriculum_json": [
            "Power BI Basics",
            "Data Modeling",
            "DAX Functions",
            "Dashboard Project",
        ],
    },
    {
        "type": COURSE_RECORDED,
        "slug": "sql",
        "title": "SQL for Data Analysis",
        "duration_label": "4+ Hours",
        "level": "Beginner",
        "short_description": "Master SQL from basics to advanced queries used in real-world analytics.",
        "overview": "Complete SQL course covering queries, joins, aggregations, and analytics use cases.",
        "price_inr": Decimal("6999.00"),
        "discounted_price_inr": Decimal("5999.00"),
        "thumbnail_path": "/recorded_images/data-analyst.webp",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/B8WCwuvthSM2E39zqlq6GL",
        "curriculum_json": [
            "SQL Basics",
            "Joins & Filtering",
            "Advanced Queries",
            "Real-world Use Cases",
        ],
    },

    # ------------------------------------------------------------------
    # WORKSHOPS / BOOTCAMPS (5) from NityaCloudTech2/src/app/workshops/data/workshopData.ts
    # ------------------------------------------------------------------
    {
        "type": COURSE_WORKSHOP,
        "slug": "ai-ml",
        "title": "AI & Machine Learning Workshop",
        "duration_label": "1 Day",
        "level": "Beginner to Intermediate",
        "short_description": "Learn fundamentals of AI, ML models, and real-world applications with hands-on sessions.",
        "overview": "Learn fundamentals of AI, ML models, and real-world applications with hands-on sessions.",
        "price_inr": Decimal("0.00"),
        "discounted_price_inr": None,
        "thumbnail_path": "/workshop_images/ai-ml.png",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/E0fzoaeilSqJmtxmENEZR8",
        "features_json": [
            "Introduction to AI & Machine Learning",
            "Hands-on ML Model Demonstration",
            "Real-World AI Applications",
        ],
    },
    {
        "type": COURSE_WORKSHOP,
        "slug": "data-science",
        "title": "Data Science Bootcamp",
        "duration_label": "1 Day",
        "level": "Beginner",
        "short_description": "Explore data analysis, visualization, and basic machine learning techniques.",
        "overview": "Explore data analysis, visualization, and basic machine learning techniques.",
        "price_inr": Decimal("49.00"),
        "discounted_price_inr": None,
        "thumbnail_path": "/workshop_images/data-science.png",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/BE5whTZ21NZ7qPwSuYmcx8",
        "features_json": [
            "Data Analysis Fundamentals",
            "Data Visualization Techniques",
            "Machine Learning Basics",
            "Hands-on Practical Exercises",
        ],
    },
    {
        "type": COURSE_WORKSHOP,
        "slug": "microsoft-fabric",
        "title": "Microsoft Fabric Workshop",
        "duration_label": "30 min",
        "level": "Intermediate",
        "short_description": "Hands-on training on Microsoft Fabric, data pipelines, and cloud analytics.",
        "overview": "Hands-on training on Microsoft Fabric, data pipelines, and cloud analytics.",
        "price_inr": Decimal("49.00"),
        "discounted_price_inr": None,
        "thumbnail_path": "/workshop_images/ms-dataengineer.jpeg",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/E17tLbNL8BuKyfXKfdwqJe",
        "features_json": [
            "Industry-Level Fabric Project Demo",
            "Azure Vs Microsoft Fabric",
            "DP-700 Certification Guidance",
            "Career & Interview Insights",
        ],
    },
    {
        "type": COURSE_WORKSHOP,
        "slug": "data-analyst",
        "title": "Data Analyst / Power-Bi Workshop",
        "duration_label": "15 Day",
        "level": "Beginner",
        "short_description": "Understand the fundamentals of data analysis, including Power BI, SQL, and visualization techniques. Learn how to extract insights from real-world data.",
        "overview": "Understand the fundamentals of data analysis, including Power BI, SQL, and visualization techniques.",
        "price_inr": Decimal("0.00"),
        "discounted_price_inr": None,
        "thumbnail_path": "/workshop_images/data-analysts.png",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/GxZiWUY54xaIfFG3o5AUen?s=cl&p=i&ilr=4",
        "features_json": [
            "Excel for Data Analysis",
            "SQL Fundamentals",
            "Power BI Dashboard Creation",
            "Business Analytics Concepts",
            "Real Dataset Practice",
            "Industry Expert Guidance",
        ],
    },
    {
        "type": COURSE_WORKSHOP,
        "slug": "python-programming",
        "title": "Python Programming Workshop",
        "duration_label": "1 Day",
        "level": "Beginner",
        "short_description": "Start your programming journey with Python. Learn syntax, logic building, and real-world applications with hands-on exercises and mini projects.",
        "overview": "Start your programming journey with Python. Learn syntax, logic building, and real-world applications with hands-on exercises and mini projects.",
        "price_inr": Decimal("49.00"),
        "discounted_price_inr": None,
        "thumbnail_path": "/workshop_images/python.png",
        "syllabus_path": None,
        "whatsapp_link": "https://chat.whatsapp.com/IhcdDy51ecu6cG0Ecpu0Ls",
        "features_json": [
            "Python Fundamentals",
            "Logic Building & Problem Solving",
            "Hands-on Coding Exercises",
            "Mini Project Development",
        ],
    },
]


def main() -> None:
    db = SessionLocal()
    try:
        keep_keys = {(raw["type"], raw["slug"]) for raw in COURSES}

        # Remove or archive any courses not in the canonical 18-course list
        existing_all = db.execute(select(Course)).scalars().all()
        for existing in existing_all:
            if (existing.type, existing.slug) in keep_keys:
                continue
            has_enr = db.execute(
                select(Enrollment.id).where(Enrollment.course_id == existing.id).limit(1)
            ).first()
            has_ord = db.execute(
                select(OrderItem.id).where(OrderItem.course_id == existing.id).limit(1)
            ).first()
            if has_enr or has_ord:
                existing.status = "archived"
                existing.enrollment_open = False
            else:
                db.delete(existing)
        db.flush()

        for raw in COURSES:
            data = dict(raw)
            videos = data.pop("videos", [])
            course = db.execute(
                select(Course).where(Course.type == data["type"], Course.slug == data["slug"])
            ).scalar_one_or_none()
            if course is None:
                course = Course(**data, status="published", enrollment_open=True)
                db.add(course)
                db.flush()
            else:
                for key, val in data.items():
                    setattr(course, key, val)
                course.status = "published"
                course.enrollment_open = True
                db.flush()

            if videos and not db.execute(
                select(CourseVideo.id).where(CourseVideo.course_id == course.id).limit(1)
            ).first():
                for idx, v in enumerate(videos):
                    db.add(
                        CourseVideo(
                            course_id=course.id,
                            title=v["title"],
                            vdocipher_video_id=v.get("vdocipher_video_id"),
                            sort_order=idx,
                        )
                    )
        db.commit()
        print(f"Synced {len(COURSES)} courses (10 live, 3 recorded, 5 workshops/bootcamps).")
    finally:
        db.close()


if __name__ == "__main__":
    main()

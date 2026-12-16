"use client";

import React from "react";

export function FabricLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M12 10L34 6L30 20L8 24L12 10Z" fill="#2DD4BF" />
      <path d="M8 24L30 20L26 32L10 35L8 24Z" fill="#0D9488" />
      <path d="M10 35L24 32L20 42L12 43L10 35Z" fill="#115E59" />
      <path d="M22 14L40 11L36 25L18 28L22 14Z" fill="#14B8A6" fillOpacity="0.9" />
    </svg>
  );
}

export function PowerBILogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="27" y="8" width="11" height="32" rx="2.5" fill="#D97706" />
      <rect x="18" y="16" width="11" height="24" rx="2.5" fill="#F59E0B" />
      <rect x="9" y="24" width="11" height="16" rx="2.5" fill="#FACC15" />
    </svg>
  );
}

export function DatabricksLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M24 6L40 15L24 24L8 15L24 6Z" fill="#FF3621" />
      <path d="M8 22L24 31L40 22V26.5L24 35.5L8 26.5V22Z" fill="#E02B16" />
      <path d="M8 31L24 40L40 31V35.5L24 44.5L8 35.5V31Z" fill="#B91C1C" />
    </svg>
  );
}

export function SnowflakeLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M24 6V42M8.4 15L39.6 33M39.6 15L8.4 33" stroke="#29B5E8" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="24" cy="24" r="4.5" fill="#0284C7" />
      <circle cx="24" cy="8" r="2.5" fill="#38BDF8" />
      <circle cx="24" cy="40" r="2.5" fill="#38BDF8" />
      <circle cx="10" cy="16" r="2.5" fill="#38BDF8" />
      <circle cx="38" cy="32" r="2.5" fill="#38BDF8" />
      <circle cx="38" cy="16" r="2.5" fill="#38BDF8" />
      <circle cx="10" cy="32" r="2.5" fill="#38BDF8" />
    </svg>
  );
}

export function AwsLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M15 26C15 20.5 19.5 16 25 16C29.8 16 33.8 19.3 34.8 23.8C37.8 24.3 40 26.9 40 30C40 33.5 37.1 36 33.5 36H15.5C11.9 36 9 33.2 9 29.8C9 26.8 11.4 24.4 14.4 24.1"
        fill="#232F3E"
      />
      <path
        d="M11 39.5C18.5 43.5 29.5 43.5 37 39"
        stroke="#FF9900"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path d="M34 37L38.5 38.8L35.8 42.5" stroke="#FF9900" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function AgenticAiLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="10" y="10" width="28" height="28" rx="9" fill="#4F46E5" />
      <circle cx="19" cy="21" r="3" fill="#FFFFFF" />
      <circle cx="29" cy="21" r="3" fill="#FFFFFF" />
      <path d="M18 30C20 32.5 28 32.5 30 30" stroke="#A5B4FC" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M24 5V10M12 24H6M42 24H38" stroke="#6366F1" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function PythonAiLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M23.8 7C16.2 7 16.8 10.3 16.8 10.3V14.2H24V15.5H13.6C13.6 15.5 8.5 14.9 8.5 22.7C8.5 30.5 12.9 30.2 12.9 30.2H15.6V26.4C15.6 26.4 15.4 22 19.9 22H27.2C27.2 22 31.3 22.1 31.3 18V11.2C31.3 11.2 31.9 7 23.8 7ZM19.8 9.4C20.6 9.4 21.2 10 21.2 10.8C21.2 11.6 20.6 12.2 19.8 12.2C19 12.2 18.4 11.6 18.4 10.8C18.4 10 19 9.4 19.8 9.4Z"
        fill="#3776AB"
      />
      <path
        d="M24.2 41C31.8 41 31.2 37.7 31.2 37.7V33.8H24V32.5H34.4C34.4 32.5 39.5 33.1 39.5 25.3C39.5 17.5 35.1 17.8 35.1 17.8H32.4V21.6C32.4 21.6 32.6 26 28.1 26H20.8C20.8 26 16.7 25.9 16.7 30V36.8C16.7 36.8 16.1 41 24.2 41ZM28.2 38.6C27.4 38.6 26.8 38 26.8 37.2C26.8 36.4 27.4 35.8 28.2 35.8C29 35.8 29.6 36.4 29.6 37.2C29.6 38 29 38.6 28.2 38.6Z"
        fill="#FACC15"
      />
    </svg>
  );
}

export function SqlDatabaseLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <ellipse cx="24" cy="13" rx="14" ry="5.5" fill="#38BDF8" />
      <path d="M10 13V23C10 26 16.3 28.5 24 28.5C31.7 28.5 38 26 38 23V13" fill="#0284C7" />
      <ellipse cx="24" cy="13" rx="14" ry="5.5" fill="#7DD3FC" />
      <path d="M10 23V35C10 38 16.3 40.5 24 40.5C31.7 40.5 38 38 38 35V23C38 26 31.7 28.5 24 28.5C16.3 28.5 10 26 10 23Z" fill="#0369A1" />
    </svg>
  );
}

export function SparkLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M28.5 8L22.5 21.5L35 19.5L19.5 40L24.5 26.5L13 28.5L28.5 8Z" fill="#EA580C" />
      <circle cx="35" cy="12" r="3.5" fill="#F97316" />
      <circle cx="13" cy="36" r="2.5" fill="#FB923C" />
    </svg>
  );
}

export function CloudAzureLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M21 10L9 36H19L26 21L21 10Z" fill="#0078D4" />
      <path d="M22.5 11L39 36H22L28.5 26.5L22.5 11Z" fill="#38BDF8" />
    </svg>
  );
}

export function DevOpsLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="8" y="14" width="14" height="14" rx="3" fill="#0EA5E9" />
      <rect x="24" y="14" width="14" height="14" rx="3" fill="#0284C7" />
      <path d="M10 31H38C38 35.5 33 39 24 39C15 39 10 35.5 10 31Z" fill="#0369A1" />
    </svg>
  );
}

export function FullStackLogo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <ellipse cx="24" cy="24" rx="17" ry="7" stroke="#06B6D4" strokeWidth="2.6" />
      <ellipse cx="24" cy="24" rx="17" ry="7" transform="rotate(60 24 24)" stroke="#06B6D4" strokeWidth="2.6" />
      <ellipse cx="24" cy="24" rx="17" ry="7" transform="rotate(120 24 24)" stroke="#06B6D4" strokeWidth="2.6" />
      <circle cx="24" cy="24" r="3.5" fill="#0891B2" />
    </svg>
  );
}

export const TECH_LOGO_OPTIONS = [
  { key: "fabric", label: "Microsoft Fabric" },
  { key: "powerbi", label: "Power BI / Analytics" },
  { key: "databricks", label: "Databricks / Lakehouse" },
  { key: "python", label: "Python / Data Science" },
  { key: "snowflake", label: "Snowflake Cloud" },
  { key: "aws", label: "AWS Cloud" },
  { key: "agentic-ai", label: "Agentic AI / LLM" },
  { key: "sql", label: "SQL & Databases" },
  { key: "spark", label: "Apache Spark" },
  { key: "azure", label: "Microsoft Azure" },
  { key: "devops", label: "DevOps & Containers" },
  { key: "fullstack", label: "Full-Stack / React" },
] as const;

export type TechLogoKey = (typeof TECH_LOGO_OPTIONS)[number]["key"];

export function TechLogo({
  nameOrSlug,
  className = "h-8 w-8",
}: {
  nameOrSlug: string;
  className?: string;
}) {
  const key = (nameOrSlug || "").toLowerCase();
  if (key.includes("fabric")) return <FabricLogo className={className} />;
  if (key.includes("databricks") || key.includes("combo")) return <DatabricksLogo className={className} />;
  if (key.includes("snowflake")) return <SnowflakeLogo className={className} />;
  if (key.includes("aws")) return <AwsLogo className={className} />;
  if (key.includes("agentic")) return <AgenticAiLogo className={className} />;
  if (key.includes("power") || key.includes("analyst") || key.includes("bi")) return <PowerBILogo className={className} />;
  if (key.includes("spark")) return <SparkLogo className={className} />;
  if (key.includes("sql") || key.includes("database")) return <SqlDatabaseLogo className={className} />;
  if (key.includes("devops") || key.includes("docker") || key.includes("kubernetes")) return <DevOpsLogo className={className} />;
  if (key.includes("fullstack") || key.includes("react") || key.includes("next")) return <FullStackLogo className={className} />;
  if (key.includes("python") || key.includes("ai") || key.includes("science") || key.includes("ml")) {
    return <PythonAiLogo className={className} />;
  }
  return <CloudAzureLogo className={className} />;
}

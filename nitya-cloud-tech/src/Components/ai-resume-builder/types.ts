export type PersonalInfo = {
  fullName: string;
  professionalTitle: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  website?: string;
  photo?: string;
};

export type ExperienceItem = {
  id: string;
  company: string;
  position: string;
  location: string;
  startDate: string;
  endDate: string;
  isCurrent?: boolean;
  responsibilities: string[];
  description?: string;
};

export type InternshipItem = {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  responsibilities: string[];
  description?: string;
};

export type EducationItem = {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  location: string;
  startDate: string;
  endDate: string;
  gpa?: string;
  highlights?: string[];
};

export type SkillCategory = {
  id?: string;
  categoryName: string;
  items: string[];
};

export type ProjectItem = {
  id: string;
  name: string;
  role?: string;
  description: string;
  techStack: string[];
  url?: string;
  highlights?: string[];
};

export type CertificationItem = {
  id?: string;
  name: string;
  issuer: string;
  date?: string;
  url?: string;
};

export type LanguageItem = {
  id?: string;
  name: string;
  proficiency: string;
};

export type CustomSection = {
  id: string;
  title: string;
  items: Array<{
    title?: string;
    subtitle?: string;
    date?: string;
    description?: string;
  }>;
};

export type ResumePreferences = {
  targetPages?: 1 | 2;
  paperFormat?: "a4" | "letter";
  fontScale?: number;
  nameScale?: number;
  lineHeight?: number;
  marginSize?: "compact" | "normal" | "spacious" | "relaxed";
  sectionGap?: "compact" | "normal" | "relaxed";
  fontFamily?: string;
  headingFont?: string;
  fontPairingId?: string;
  headingCase?: "uppercase" | "capitalize" | "none";
  letterSpacing?: "tight" | "normal" | "wide";
  headerStyle?: "auto" | "split" | "centered" | "centered-boxed" | "banner" | "accent-bar" | "minimal";
  skillStyle?: "auto" | "pills" | "outlined" | "compact" | "bars";
  primaryColor?: string;
  themeColor?: string;
  accentColor?: string;
  textColor?: string;
  backgroundColor?: string;
  layout?: string;
  dividerStyle?: string;
  bulletStyle?: string;
  sectionOrder?: string[];
  sectionVisibility?: Record<string, boolean>;
  hiddenSections?: string[];
  [key: string]: unknown;
};

export type StudioResumeData = {
  schemaVersion?: string;
  templateId: string;
  personalInfo: PersonalInfo;
  professionalSummary: string;
  experience: ExperienceItem[];
  internships: InternshipItem[];
  education: EducationItem[];
  skills: SkillCategory[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  achievements?: Array<{ title: string; description?: string; date?: string }>;
  languages: LanguageItem[];
  customSections: CustomSection[];
  preferences: ResumePreferences;
  [key: string]: unknown;
};

export type SavedResumeRecord = {
  id: number;
  title: string;
  template_id: string | null;
  target_role: string | null;
  data: Partial<StudioResumeData>;
  ats_score: number | null;
  jd_match_score: number | null;
  status: string;
  generated_count: number;
  created_at: string;
  updated_at: string;
};

export function createEmptyResumeData(templateId = "ats-classic"): StudioResumeData {
  return {
    schemaVersion: "1.1.0",
    templateId,
    personalInfo: {
      fullName: "",
      professionalTitle: "",
      email: "",
      phone: "",
      location: "",
      linkedin: "",
      github: "",
      portfolio: "",
    },
    professionalSummary: "",
    experience: [],
    internships: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
    customSections: [],
    preferences: {
      paperFormat: "a4",
      targetPages: 1,
      fontScale: 1,
      lineHeight: 1.35,
      marginSize: "normal",
    },
  };
}

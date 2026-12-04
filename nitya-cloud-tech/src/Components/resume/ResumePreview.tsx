"use client";

export type ResumeData = {
  contact?: {
    name?: string;
    email?: string;
    phone?: string;
    location?: string;
    linkedin?: string;
    github?: string;
  };
  summary?: string;
  skills?: string[];
  experience?: {
    title?: string;
    company?: string;
    duration?: string;
    bullets?: string[];
  }[];
  projects?: {
    name?: string;
    bullets?: string[];
  }[];
  education?: ({ raw?: string; degree?: string; institution?: string; year?: string } | string)[];
  certifications?: string[];
  achievements?: string[];
  source?: {
    filename?: string;
    kind?: string;
    pages?: number;
    ocr_used?: boolean;
  };
};

export type ResumeTemplateId = "classic" | "modern" | "minimal";

export function ResumePreview({
  title,
  targetRole,
  data,
  templateId = "classic",
}: {
  title: string;
  targetRole?: string | null;
  data: ResumeData;
  templateId?: ResumeTemplateId;
}) {
  const contact = data.contact ?? {};
  const name = contact.name?.trim() || title || "Your Name";
  const contactLine = [contact.email, contact.phone, contact.location, contact.linkedin, contact.github]
    .map((v) => v?.trim())
    .filter(Boolean);
  const skills = (data.skills ?? []).filter(Boolean);
  const experience = data.experience ?? [];
  const projects = data.projects ?? [];
  const education = data.education ?? [];
  const certifications = (data.certifications ?? []).filter(Boolean);
  const achievements = (data.achievements ?? []).filter(Boolean);

  const accentClass =
    templateId === "modern"
      ? "text-sky-700 border-sky-200"
      : templateId === "minimal"
        ? "text-slate-900 border-slate-300"
        : "text-blue-800 border-blue-200";

  const headerLayout =
    templateId === "modern"
      ? "border-l-4 border-sky-600 pl-4"
      : templateId === "minimal"
        ? "border-b border-slate-300 pb-3"
        : "border-b-2 border-blue-800 pb-3 text-center";

  return (
    <article
      id="resume-print-sheet"
      className="mx-auto w-full max-w-[794px] rounded-[var(--ui-radius)] border border-slate-200 bg-white p-6 text-slate-900 shadow-sm sm:p-9 print:border-0 print:p-0 print:shadow-none"
    >
      <header className={headerLayout}>
        <h2 className="text-2xl font-bold tracking-tight text-slate-950">{name}</h2>
        {targetRole ? (
          <p className={`mt-0.5 text-sm font-semibold ${accentClass.split(" ")[0]}`}>{targetRole}</p>
        ) : null}
        {contactLine.length > 0 ? (
          <p className="mt-1.5 text-xs text-slate-600">{contactLine.join("  •  ")}</p>
        ) : null}
      </header>

      {data.summary?.trim() ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Professional Summary
          </h3>
          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-700">
            {data.summary}
          </p>
        </section>
      ) : null}

      {skills.length > 0 ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Skills
          </h3>
          {templateId === "modern" ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {skills.map((skill, idx) => (
                <span
                  key={`${skill}-${idx}`}
                  className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-slate-700">{skills.join(" • ")}</p>
          )}
        </section>
      ) : null}

      {experience.length > 0 ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Work Experience
          </h3>
          <div className="mt-2 space-y-3">
            {experience.map((exp, idx) => (
              <div key={idx}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs font-bold text-slate-900">
                    {[exp.title, exp.company].filter(Boolean).join(" — ") || "Role"}
                  </p>
                  {exp.duration ? (
                    <span className="text-[11px] text-slate-500">{exp.duration}</span>
                  ) : null}
                </div>
                {(exp.bullets ?? []).length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-slate-700">
                    {(exp.bullets ?? []).map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {projects.length > 0 ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Projects
          </h3>
          <div className="mt-2 space-y-2.5">
            {projects.map((proj, idx) => (
              <div key={idx}>
                <p className="text-xs font-bold text-slate-900">{proj.name || "Project"}</p>
                {(proj.bullets ?? []).length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-slate-700">
                    {(proj.bullets ?? []).map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {education.length > 0 ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Education
          </h3>
          <ul className="mt-2 space-y-1 text-xs text-slate-700">
            {education.map((edu, idx) => {
              const line =
                typeof edu === "string"
                  ? edu
                  : edu.raw || [edu.degree, edu.institution, edu.year].filter(Boolean).join(" — ");
              return line ? <li key={idx}>{line}</li> : null;
            })}
          </ul>
        </section>
      ) : null}

      {certifications.length > 0 ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Certifications
          </h3>
          <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-slate-700">
            {certifications.map((cert, idx) => (
              <li key={idx}>{cert}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {achievements.length > 0 ? (
        <section className="mt-4">
          <h3 className={`border-b pb-1 text-xs font-bold uppercase tracking-wider ${accentClass}`}>
            Achievements
          </h3>
          <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-slate-700">
            {achievements.map((ach, idx) => (
              <li key={idx}>{ach}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

import Link from "next/link";
import { CanvasSectionHeader, NeonSuperscriptTag } from "@/Components/y2k/Y2KPrimitives";

const faqs = [
  {
    q: "What technologies are covered in the training programs?",
    a: "Live and self-paced tracks cover Microsoft Fabric, Databricks, Snowflake, AWS Data Engineering, SQL, Power BI, Python, Data Science, and Agentic AI.",
  },
  {
    q: "Are classes instructor-led or self-paced?",
    a: "Both formats are available. Live cohorts include scheduled instructor-led sessions with Q&A, while recorded tracks allow self-paced study with downloadable materials.",
  },
  {
    q: "Do programs include practical projects?",
    a: "Yes. Every program includes hands-on assignments and an end-to-end capstone project using realistic datasets and production-style architectures.",
  },
  {
    q: "Are certification examination fees included?",
    a: "Training prepares you for vendor exams (such as DP-700, PL-300, or SnowPro Core), but official vendor examination vouchers are not included in course fees unless explicitly stated.",
  },
  {
    q: "What are the eligibility requirements?",
    a: "Most foundational tracks (Data Analyst, SQL, Python) are open to graduates and students from any stream. Advanced cloud tracks recommend basic SQL or programming familiarity.",
  },
  {
    q: "Are corporate training programs available?",
    a: "Yes. We deliver customized corporate workshops and team upskilling tailored to your organization's data stack and reporting workflows.",
  },
  {
    q: "How can I enquire about upcoming batches?",
    a: "You can check individual program pages under /programs or reach our team directly via the /contact form or +91 8879994576.",
  },
  {
    q: "What career support is available?",
    a: "Learners receive guided capstone portfolio reviews, architectural feedback, mock technical preparation, and placement assistance aligned with real data and cloud roles.",
  },
];

export default function FaqSection() {
  return (
    <section className="border-t-2 border-[#111111]/15 px-5 py-16 sm:px-8">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.75fr_1.25fr]">
        <div>
          <CanvasSectionHeader
            eyebrow="FAQ"
            title="questions before you enrol"
            subtitle="Clear answers on curriculum, live schedules, projects, certifications, and corporate training."
          />
          <Link
            href="/contact"
            className="mt-6 inline-flex items-center justify-center rounded-xl border-2 border-[#111111] bg-[#7CFF00] px-5 py-2.5 text-sm font-bold text-[#111111] shadow-[3px_3px_0_#111111] transition hover:-translate-y-0.5"
          >
            Ask about upcoming batches →
          </Link>
        </div>

        <div className="space-y-3">
          {faqs.map((item, idx) => (
            <div key={item.q} className="y2k-card-lavender rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-bold text-[#111111]">{item.q}</h3>
                <NeonSuperscriptTag>0{idx + 1}</NeonSuperscriptTag>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

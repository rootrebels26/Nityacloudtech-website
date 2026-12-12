import {
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  Layers3,
  UserRoundCheck,
} from "lucide-react";

const selfLearning = [
  "Unstructured learning path",
  "Limited real-world exposure",
  "No personalized guidance",
  "Difficulty staying consistent",
  "No clear job-readiness roadmap",
];

const guidedLearning = [
  "Structured learning roadmap",
  "Industry-level projects",
  "Live mentor support",
  "Consistent guided progress",
  "Clear path to job readiness",
];

export default function StructuredLearningSection() {
  return (
    <section className="relative overflow-hidden border-t-2 border-[#111111] bg-white px-4 py-20 text-[#111111] sm:px-6 lg:px-10">
      <div className="relative mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="font-y2k-mono mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[#111111] bg-[#7CFF00] px-4 py-1.5 text-xs font-bold text-[#111111]">
            <Compass size={15} />
            Why Structured Learning Matters
          </div>

          <h2 className="font-jakarta text-3xl font-extrabold tracking-tight text-[#111111] sm:text-4xl lg:text-5xl">
            Resources are everywhere.{" "}
            <span className="text-[#6D28D9]">
              Direction is rare.
            </span>
          </h2>

          <p className="mt-5 text-base leading-7 text-[#4A4A5A] sm:text-lg">
            Most learners do not struggle because of lack of content. They
            struggle because they lack structure, mentorship, consistency, and a
            clear path toward job-ready skills.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          {/* Self Learning Card */}
          <div className="y2k-card p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#111111] bg-[#FAF8FF] text-[#4A4A5A]">
                <BookOpen size={26} />
              </div>

              <div>
                <p className="font-y2k-mono text-xs font-bold uppercase tracking-[0.2em] text-[#4A4A5A]">
                  Self Learning
                </p>
                <h3 className="font-jakarta text-2xl font-extrabold text-[#111111]">
                  Free Resources
                </h3>
              </div>
            </div>

            <div className="space-y-4">
              {selfLearning.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-xl border border-[#111111]/20 bg-[#FAF8FF] p-4"
                >
                  <div className="mt-2 h-2 w-2 rounded-full bg-[#4A4A5A]" />
                  <p className="text-sm leading-6 text-[#4A4A5A]">{item}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Guided Learning Card */}
          <div className="y2k-card-lavender relative overflow-hidden p-6 sm:p-8">
            <div className="relative mb-6 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#111111] bg-[#7CFF00] text-[#111111]">
                <Layers3 size={26} />
              </div>

              <div>
                <p className="font-y2k-mono text-xs font-bold uppercase tracking-[0.2em] text-[#6D28D9]">
                  Guided Program
                </p>
                <h3 className="font-jakarta text-2xl font-extrabold text-[#111111]">
                  Nitya CloudTech
                </h3>
              </div>
            </div>

            <div className="relative space-y-4">
              {guidedLearning.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-xl border border-[#111111] bg-white p-4"
                >
                  <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0 text-[#6D28D9]"
                  />
                  <p className="text-sm font-medium leading-6 text-[#111111]">{item}</p>
                </div>
              ))}
            </div>

            <div className="relative mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#111111] bg-white p-4">
                <UserRoundCheck className="mb-3 text-[#6D28D9]" size={22} />
                <p className="font-jakarta text-sm font-bold text-[#111111]">
                  Mentor-led sessions
                </p>
                <p className="mt-1 text-xs leading-5 text-[#4A4A5A]">
                  Learn with live guidance and doubt support.
                </p>
              </div>

              <div className="rounded-xl border border-[#111111] bg-white p-4">
                <BriefcaseBusiness
                  className="mb-3 text-[#6D28D9]"
                  size={22}
                />
                <p className="font-jakarta text-sm font-bold text-[#111111]">
                  Career-focused path
                </p>
                <p className="mt-1 text-xs leading-5 text-[#4A4A5A]">
                  Build skills aligned with real job roles.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
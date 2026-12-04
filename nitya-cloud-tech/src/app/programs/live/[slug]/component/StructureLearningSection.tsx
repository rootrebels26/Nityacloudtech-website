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
    <section className="relative overflow-hidden bg-slate-950 px-4 py-20 text-white sm:px-6 lg:px-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.16),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.14),transparent_35%)]" />

      <div className="relative mx-auto max-w-7xl">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-blue-400/10 px-4 py-2 text-sm font-semibold text-cyan-200">
            <Compass size={16} />
            Why Structured Learning Matters
          </div>

          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
            Resources are everywhere.{" "}
            <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
              Direction is rare.
            </span>
          </h2>

          <p className="mt-5 text-base leading-7 text-slate-300 sm:text-lg">
            Most learners do not struggle because of lack of content. They
            struggle because they lack structure, mentorship, consistency, and a
            clear path toward job-ready skills.
          </p>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          {/* Self Learning Card */}
          <div className="rounded-[32px] border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur-xl sm:p-8">
            <div className="mb-6 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-300">
                <BookOpen size={26} />
              </div>

              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">
                  Self Learning
                </p>
                <h3 className="text-2xl font-bold text-white">
                  Free Resources
                </h3>
              </div>
            </div>

            <div className="space-y-4">
              {selfLearning.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-4"
                >
                  <div className="mt-1 h-2 w-2 rounded-full bg-slate-500" />
                  <p className="text-sm leading-6 text-slate-300">{item}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Guided Learning Card */}
          <div className="relative overflow-hidden rounded-[32px] border border-blue-400/20 p-6 shadow-2xl shadow-cyan-950/30 backdrop-blur-xl sm:p-8">
            <div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
            <div className="absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />

            <div className="relative mb-6 flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-blue-400/20 text-cyan-300">
                <Layers3 size={26} />
              </div>

              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
                  Guided Program
                </p>
                <h3 className="text-2xl font-bold text-white">
                  Nitya CloudTech
                </h3>
              </div>
            </div>

            <div className="relative space-y-4">
              {guidedLearning.map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-3 rounded-2xl border border-cyan-400/10 bg-white/[0.05] p-4"
                >
                  <CheckCircle2
                    size={18}
                    className="mt-0.5 shrink-0 text-emerald-300"
                  />
                  <p className="text-sm leading-6 text-slate-100">{item}</p>
                </div>
              ))}
            </div>

            <div className="relative mt-6 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                <UserRoundCheck className="mb-3 text-cyan-300" size={22} />
                <p className="text-sm font-semibold text-white">
                  Mentor-led sessions
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-300">
                  Learn with live guidance and doubt support.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                <BriefcaseBusiness
                  className="mb-3 text-cyan-300"
                  size={22}
                />
                <p className="text-sm font-semibold text-white">
                  Career-focused path
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-300">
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
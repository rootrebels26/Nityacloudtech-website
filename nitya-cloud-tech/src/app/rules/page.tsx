import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rules & Guidelines | Nitya CloudTech",
  description:
    "Read the Rules & Guidelines for learners using Nitya CloudTech training programs, workshops, and course materials.",
};

export default function RulesPage() {
  return (
    <section className="relative min-h-screen overflow-hidden bg-[#07111f] py-24 text-white">
      {/* Background glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(37,99,235,0.14),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(34,211,238,0.08),transparent_22%)]" />
      <div className="absolute top-[-8%] left-[8%] h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />
      <div className="absolute bottom-[-8%] right-[8%] h-72 w-72 rounded-full bg-cyan-400/10 blur-3xl" />

      <div className="relative mx-auto max-w-5xl px-6">
        {/* Header */}
        <div className="mb-12 text-center">
          

          <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl">
            Rules &{" "}
            <span className="text-blue-400">Guidelines</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            These rules are designed to maintain a professional, respectful, and
            productive learning environment for all learners at Nitya CloudTech.
          </p>

          <p className="mt-3 text-sm text-slate-400">
            Last updated: {new Date().getFullYear()}
          </p>
        </div>

        {/* Content card */}
        <div className="rounded-[28px] border border-white/10 bg-white/[0.04] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-10">
          <div className="space-y-10 text-slate-300">
            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                1. Respectful Conduct
              </h2>
              <p className="leading-8">
                All learners are expected to communicate respectfully with
                mentors, trainers, staff, and fellow students. Any form of
                abusive, inappropriate, discriminatory, or disruptive behavior
                will not be tolerated.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                2. Personal Use Only
              </h2>
              <p className="leading-8">
                Course access is granted for personal learning only. Sharing
                login credentials, recordings, study materials, notes, or any
                premium content with others is strictly prohibited.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                3. No Unauthorized Recording or Distribution
              </h2>
              <p className="leading-8">
                Learners must not record, copy, redistribute, publish, or resell
                any live session, recorded lecture, training material, document,
                or internal resource provided by Nitya CloudTech without prior
                written permission.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                4. Participation & Learning Responsibility
              </h2>
              <p className="leading-8">
                Learners are encouraged to attend sessions regularly, complete
                assignments, practice the provided concepts, and actively
                participate in the training process. Outcomes improve when
                learners consistently engage with the material.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                5. Ethical Use of Resources
              </h2>
              <p className="leading-8">
                Any tools, projects, assignments, practice environments, or
                learning resources shared during the course must be used only
                for legitimate educational purposes. Misuse of resources,
                plagiarism, or dishonest representation of work is not allowed.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                6. Community Behavior
              </h2>
              <p className="leading-8">
                In WhatsApp groups, live sessions, discussion channels, and
                other community spaces, learners must avoid spam, irrelevant
                promotions, personal attacks, or posting content that disturbs
                the learning environment.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                7. Access Suspension or Termination
              </h2>
              <p className="leading-8">
                Nitya CloudTech reserves the right to suspend or terminate
                access to any learner who violates these rules, misuses course
                access, engages in harmful behavior, or compromises the integrity
                of the learning environment.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                8. Contact
              </h2>
              <p className="leading-8">
                For any questions regarding these rules or learner conduct, you
                may contact us at:
              </p>
              <p className="mt-3 font-medium text-blue-400">
                info@nityacloudtech.com
              </p>
            </section>
          </div>
        </div>
      </div>
    </section>
  );
}
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms & Conditions | Nitya CloudTech",
  description:
    "Read the Terms & Conditions for using Nitya CloudTech services, courses, and training programs.",
};

export default function Terms() {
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
            Terms &{" "}
            <span className="text-blue-400">Conditions</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            These terms govern your access to and use of Nitya CloudTech
            services, training programs, workshops, and course materials.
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
                1. Use of Services
              </h2>
              <p className="leading-8">
                Our courses, workshops, training sessions, and related services
                are intended for educational and professional development
                purposes only. Users agree to use the platform responsibly and
                must not engage in any activity that may disrupt, misuse, or
                harm the services provided by Nitya CloudTech.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                2. Course Access
              </h2>
              <p className="leading-8">
                Access to live classes, recorded sessions, downloadable
                resources, assignments, and learning materials is granted only
                to registered users. Sharing login credentials, course access,
                or purchased content with others is strictly prohibited and may
                result in suspension or termination of access.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                3. Payments & Refunds
              </h2>
              <p className="leading-8">
                All payments for courses, workshops, and related services are
                processed securely through authorized payment gateways. Any
                refund policy, if applicable, will be communicated clearly
                before purchase. By making a payment, you agree to the pricing,
                fee structure, and any relevant payment terms displayed at the
                time of registration.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                4. Intellectual Property
              </h2>
              <p className="leading-8">
                All course content, videos, presentations, branding, training
                materials, assignments, documents, and website content are the
                intellectual property of Nitya CloudTech unless otherwise
                stated. Users may not copy, reproduce, distribute, publish,
                record, resell, or reuse any part of the content without prior
                written permission.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                5. Limitation of Liability
              </h2>
              <p className="leading-8">
                Nitya CloudTech shall not be held liable for any direct,
                indirect, incidental, or consequential damages arising from the
                use of our website, services, training programs, or third-party
                platforms used in connection with our offerings. Users are
                responsible for how they apply the learning, tools, or advice
                received through our services.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                6. Modifications
              </h2>
              <p className="leading-8">
                We reserve the right to update, revise, or modify these Terms &
                Conditions at any time. Any changes will become effective upon
                being published on this page. Continued use of our services
                after such updates constitutes acceptance of the revised terms.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                7. Contact
              </h2>
              <p className="leading-8">
                For any questions, concerns, or clarifications regarding these
                Terms & Conditions, you may contact us at:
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
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy | Nitya CloudTech",
  description:
    "Learn how Nitya CloudTech collects, uses, and protects your personal information while using our services.",
};

export default function PrivacyPolicy() {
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
            Privacy{" "}
            <span className="text-blue-400">Policy</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            This policy explains how Nitya CloudTech collects, uses, and protects
            your personal information when you use our website, training programs,
            and services.
          </p>

          <p className="mt-3 text-sm text-slate-400">
            Last updated: {new Date().getFullYear()}
          </p>
        </div>

        {/* Content Card */}
        <div className="rounded-[28px] border border-white/10 bg-white/[0.04] p-8 shadow-[0_10px_40px_rgba(0,0,0,0.35)] backdrop-blur-xl md:p-10">
          <div className="space-y-10 text-slate-300">

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                1. Information We Collect
              </h2>
              <p className="leading-8">
                We may collect personal information such as your name, email
                address, phone number, and course-related details when you
                register for our programs, workshops, or services.
              </p>
              <ul className="mt-4 list-disc pl-6 space-y-2">
                <li>Contact information (name, email, phone number)</li>
                <li>Course registration and enrollment details</li>
                <li>Payment-related information (processed securely via third-party providers)</li>
                <li>Communication data (emails, WhatsApp interactions)</li>
                <li>Website usage and analytics data</li>
              </ul>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                2. How We Use Your Information
              </h2>
              <p className="leading-8">
                Your information is used to deliver services efficiently and
                improve your learning experience.
              </p>
              <ul className="mt-4 list-disc pl-6 space-y-2">
                <li>To provide access to courses and training programs</li>
                <li>To communicate updates, schedules, and important information</li>
                <li>To improve course content and platform performance</li>
                <li>To send relevant offers or learning opportunities</li>
                <li>To process payments securely</li>
              </ul>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                3. Data Sharing & Third Parties
              </h2>
              <p className="leading-8">
                We do not sell your personal data. Your information may be shared
                with trusted third-party services only when necessary to provide
                our services.
              </p>
              <ul className="mt-4 list-disc pl-6 space-y-2">
                <li>Payment gateways (e.g., Razorpay)</li>
                <li>Email and communication tools</li>
                <li>Analytics and performance tracking tools</li>
              </ul>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                4. Data Security
              </h2>
              <p className="leading-8">
                We take appropriate technical and organizational measures to
                protect your personal data from unauthorized access, misuse,
                loss, or disclosure.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                5. Cookies & Tracking
              </h2>
              <p className="leading-8">
                Our website may use cookies and similar technologies to enhance
                user experience, analyze traffic, and improve functionality.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                6. Your Rights
              </h2>
              <p className="leading-8">
                You have the right to access, update, or request deletion of your
                personal data. You may also opt out of receiving promotional
                communications at any time.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                7. Policy Updates
              </h2>
              <p className="leading-8">
                We may update this Privacy Policy from time to time. Any changes
                will be posted on this page with the updated date.
              </p>
            </section>

            <section>
              <h2 className="mb-3 text-2xl font-semibold text-white">
                8. Contact
              </h2>
              <p className="leading-8">
                For any questions regarding this Privacy Policy, you can contact
                us at:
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
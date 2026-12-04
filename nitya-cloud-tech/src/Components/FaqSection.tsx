import Link from "next/link";

const faqs = [
  {
    q: "How do I join a live class?",
    a: "Every class in your course room has a meeting link that becomes visible to enrolled students. You open it directly from the class page — there is nothing else to install.",
  },
  {
    q: "Where are recordings and study material stored?",
    a: "Instructors upload recordings and PDFs to their own Google Drive and attach the links to each topic. The platform stores and protects the link, but the instructor controls the Drive sharing setting.",
  },
  {
    q: "What happens if a Drive file says 'request access'?",
    a: "That means the instructor has not shared that file with your Google account yet. The class page shows this note, and you can ask your instructor in the course chat.",
  },
  {
    q: "Do the AI tools use my resume freely?",
    a: "No. Uploaded resumes are stored in a private folder that only your account can read, and AI generation runs only when the provider is configured. If it is not configured the tool tells you instead of producing fake output.",
  },
  {
    q: "How is AI usage metered?",
    a: "Quotas are counted on the server against your active plan. A resume generation or interview minute is only counted once the operation succeeds, and allowances reset monthly.",
  },
  {
    q: "How do payments and refunds work?",
    a: "Payments are processed by Razorpay and verified on the server with a signature — a plan is never activated by the browser. For an invoice or refund, contact the team with your order reference.",
  },
];

export default function FaqSection() {
  return (
    <section className="bg-[#f5f9ff] px-6 py-20 lg:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-700">FAQ</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 md:text-4xl">
            Straight answers before you enrol
          </h2>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            Still unsure about a program, a plan or an invoice? Talk to the team and we will point you
            to the right option.
          </p>
          <Link
            href="/contact"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-800"
          >
            Contact the team
          </Link>
        </div>

        <div className="divide-y divide-slate-200 rounded-[1.5rem] border border-slate-200 bg-white">
          {faqs.map((faq) => (
            <details key={faq.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-900 marker:hidden">
                {faq.q}
                <span
                  aria-hidden="true"
                  className="text-lg leading-none text-slate-400 transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-2 pr-6 text-sm leading-7 text-slate-600">{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

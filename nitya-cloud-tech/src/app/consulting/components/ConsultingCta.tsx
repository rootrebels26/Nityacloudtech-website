"use client";

import { motion } from "framer-motion";
import { ArrowRight, Phone, } from "lucide-react";
import Link from "next/link";

const callouts = [
  "Business-aligned consulting conversation",
  "Practical solution scoping",
  "Clear path from discussion to execution",
];

export default function ConsultingCTA() {
  return (
    <section className="bg-white px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ amount: 0.18 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="rounded-[2rem] border border-slate-200 bg-slate-50 p-6 md:p-8 lg:p-10"
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            <div className="max-w-2xl">
              <span className="inline-flex rounded-full border border-blue-100 bg-white px-4 py-2 text-sm font-medium text-blue-900">
                Start the Conversation
              </span>

              <h2 className="mt-6 text-3xl font-semibold tracking-tight text-slate-950 lg:text-4xl">
                Ready to discuss the next phase of your data, cloud, or AI initiative?
              </h2>

              <p className="mt-5 max-w-xl text-base leading-8 text-slate-600">
                Whether you are planning a new solution, improving reporting,
                modernizing workflows, or exploring automation opportunities, we
                can help shape a practical consulting path forward.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {callouts.map((item) => (
                  
                  <div
                    key={item}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-700"
                  > 
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[1.75rem] border border-slate-200 bg-white p-5 lg:p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-blue-900">
                Next Step
              </p>

              <h3 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">
                Speak with our team about your business requirement.
              </h3>

              <p className="mt-3 text-sm leading-7 text-slate-600">
                Share your goals, current challenge, and delivery context. We’ll
                help you evaluate the right consulting direction.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Link
                  href="/contact?type=consulting"
                  className="group inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-950 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  Book a Discussion
                  <ArrowRight
                    size={16}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </Link>

                <Link
                  href="/contact?type=consulting"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  <Phone size={16} />
                  Contact Our Team
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

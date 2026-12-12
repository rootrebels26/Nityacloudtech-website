"use client";

import { motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Phone } from "lucide-react";
import Link from "next/link";

const callouts = [
  "Business-aligned consulting conversation",
  "Practical solution scoping",
  "Clear path from discussion to execution",
];

export default function ConsultingCTA() {
  return (
    <section className="bg-white px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      <div className="mx-auto max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45 }}
          className="rounded-3xl bg-gradient-to-br from-[#0B102E] via-[#172259] to-[#243B94] p-7 text-white shadow-xl sm:p-10 lg:p-12"
        >
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                Start the Conversation
              </span>

              <h2 className="mt-4 text-3xl font-bold tracking-tight text-white lg:text-4xl">
                Ready to discuss the next phase of your data, cloud, or AI
                initiative?
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
                Whether you are planning a new solution, improving reporting,
                modernizing workflows, or exploring automation opportunities, we
                can help shape a practical consulting path forward.
              </p>

              <ul className="mt-6 grid gap-2.5 sm:grid-cols-3">
                {callouts.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 rounded-xl border border-white/15 bg-white/10 p-3 text-xs leading-5 text-slate-100"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white p-6 text-[#111827] shadow-lg">
              <span className="inline-block rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#3B5BDB]">
                Next Step
              </span>

              <h3 className="mt-3 text-xl font-bold tracking-tight text-[#202658]">
                Speak with our team about your business requirement.
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-[#4B5563]">
                Share your goals, current challenge, and delivery context. We’ll
                help you evaluate the right consulting direction.
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <Link
                  href="/contact?type=consulting"
                  className="y2k-btn-primary w-full justify-center text-sm"
                >
                  Book a Discussion
                  <ArrowRight size={16} />
                </Link>

                <Link
                  href="/contact"
                  className="y2k-btn-secondary w-full justify-center text-sm"
                >
                  <Phone size={15} />
                  Contact Us
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

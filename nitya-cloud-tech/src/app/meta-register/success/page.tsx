
import {
  CheckCircle2,
  ArrowRight,
  MessageCircle,
} from "lucide-react";

export default function SuccessPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-blue-50 via-white to-indigo-100 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">

      {/* Background Blobs */}
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-blue-300/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-10 h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl" />

      <div className="relative w-full max-w-2xl rounded-3xl border border-white/60 bg-white/90 p-6 shadow-2xl backdrop-blur-xl sm:p-8 lg:p-12">

        {/* Success Icon */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 sm:h-24 sm:w-24">
          <CheckCircle2 className="h-12 w-12 text-green-600 sm:h-14 sm:w-14" />
        </div>

        {/* Badge */}
        <div className="mt-5 flex justify-center">
          <span className="rounded-full bg-green-100 px-4 py-2 text-center text-xs font-semibold text-green-700 sm:text-sm">
            Registration Completed Successfully
          </span>
        </div>

        {/* Heading */}
        <h1 className="mt-6 text-center text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl lg:text-4xl">
          🎉 You&apos;re Registered!
        </h1>

        {/* Description */}
        <p className="mx-auto mt-5 max-w-xl text-center text-sm leading-7 text-slate-600 sm:text-base">
          Thank you for registering for the{" "}
          <span className="font-semibold text-blue-600">
            Microsoft Fabric Training Program
          </span>
          .
          <br className="hidden sm:block" />
          Your registration has been received successfully.
        </p>

        <p className="mt-4 text-center text-sm leading-7 text-slate-600 sm:text-base">
          Our team will contact you shortly with the next steps,
          batch details, and course schedule.
        </p>

        {/* CTA */}
        <div className="mt-8 flex flex-col gap-4 sm:mt-10">

          <a
            href="https://chat.whatsapp.com/H7wG27XRZ6vChKR6xfIL9S"
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-6 py-4 text-base font-semibold text-white shadow-lg transition-all duration-300 hover:-translate-y-1 hover:bg-green-700 sm:text-lg"
          >
            <MessageCircle className="h-5 w-5 flex-shrink-0" />
            <span>Join WhatsApp Community</span>
            <ArrowRight className="h-5 w-5 flex-shrink-0" />
          </a>

        </div>

        {/* Footer */}
        <div className="mt-8 border-t border-slate-200 pt-6 sm:mt-10">

          <p className="text-center text-sm text-slate-500">
            Please join our WhatsApp Community to receive:
          </p>

        </div>

      </div>

    </main>
  );
}
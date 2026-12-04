"use client";

import Link from "next/link";

export default function PlacementSuccess() {
  return (
    <section className="min-h-screen flex items-center justify-center bg-gradient-to-r from-cyan-100 to-pink-100 p-6">
      <div className="success-box text-center bg-white p-12 rounded-2xl shadow-lg max-w-md w-full">
        <h1 className="text-4xl font-bold text-blue-600 mb-4">🎉 Registration Successful!</h1>
        <p className="text-gray-700 mb-6">
          Thank you for registering for the placement support program. 
          We will contact you shortly with further details.
        </p>

        <div className="flex flex-col gap-4">
          <Link 
            href="/careers" 
            className="bg-blue-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-blue-600 transition"
          >
            Back to Careers Page
          </Link>
          <a 
            href="https://chat.whatsapp.com/H4wFmv54LC3BuewrN7zXGf" 
            target="_blank" 
            className="bg-green-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-green-600 transition"
          >
            Join WhatsApp Group
          </a>
        </div>
      </div>
    </section>
  );
}
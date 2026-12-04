"use client";

import { LoaderCircle } from "lucide-react";

export default function Loader() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="w-[350px] rounded-3xl bg-white p-8 text-center shadow-2xl">

        <LoaderCircle className="mx-auto h-14 w-14 animate-spin text-blue-600" />

        <h2 className="mt-6 text-2xl font-bold text-gray-900">
          Registering...
        </h2>

        <p className="mt-3 text-gray-600">
          Please wait while we save your registration.
        </p>

      </div>
    </div>
  );
}
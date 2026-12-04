"use client";
import RegistrationForm from "@/Components/meta-register/RegistrationForm";
import {
  GraduationCap,
  Laptop,
  Award,
  BriefcaseBusiness,
  Star,
 
  BookOpen,
} from "lucide-react";

export default function RegisterPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-white">
      <div className="container mx-auto max-w-7xl px-6 py-10 lg:py-16">
        <div className="grid items-center gap-14 lg:grid-cols-2">

         {/* Left Section */}
<div className="max-w-xl">

  {/* Badge */}
  <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 ring-1 ring-blue-100">
    <BookOpen className="h-4 w-4" />
    Microsoft Fabric Training Program
  </div>

  {/* Heading */}
  <h1 className="mt-6 text-4xl font-extrabold leading-tight text-gray-900 lg:text-5xl">
    Become a
    <span className="block text-blue-600">
      Microsoft Fabric
    </span>
    Data Engineer
  </h1>

  {/* Description */}
  <p className="mt-6 text-lg leading-8 text-gray-600">
    Gain practical experience in Microsoft Fabric with live instructor-led
    training, real-world projects, certification guidance, and career
    support from industry experts.
  </p>

  {/* Rating */}
  <div className="mt-8 flex items-center gap-3">

    <div className="flex">
      {[...Array(5)].map((_, index) => (
        <Star
          key={index}
          className="h-5 w-5 fill-yellow-400 text-yellow-400"
        />
      ))}
    </div>

    <span className="font-semibold text-gray-800">
      4.9/5
    </span>

    <span className="text-gray-500">
      Trusted by 500+ Learners
    </span>

  </div>

  {/* Benefits */}

  <div className="mt-10 space-y-5">

    <div className="flex items-center gap-4">
      <GraduationCap className="h-6 w-6 text-blue-600" />
      <span className="text-gray-700">
        Live Instructor-Led Training
      </span>
    </div>

    <div className="flex items-center gap-4">
      <Laptop className="h-6 w-6 text-blue-600" />
      <span className="text-gray-700">
        Hands-on Industry Projects
      </span>
    </div>

    <div className="flex items-center gap-4">
      <Award className="h-6 w-6 text-blue-600" />
      <span className="text-gray-700">
        Microsoft Fabric Certification Guidance
      </span>
    </div>

    <div className="flex items-center gap-4">
      <BriefcaseBusiness className="h-6 w-6 text-blue-600" />
      <span className="text-gray-700">
        Resume Building & Interview Preparation
      </span>
    </div>

  </div>

  {/* Stats */}

  <div className="mt-12 flex items-center gap-12 border-t border-gray-200 pt-8">

    <div>
      <h2 className="text-4xl font-bold text-blue-600">
        500+
      </h2>

      <p className="mt-1 text-sm text-gray-600">
        Students Trained
      </p>
    </div>

    <div>
      <h2 className="text-4xl font-bold text-blue-600">
        100%
      </h2>

      <p className="mt-1 text-sm text-gray-600">
        Practical Learning
      </p>
    </div>

  </div>

</div>

          {/* Right Section */}

          <div className="lg:sticky lg:top-10">

            <div className="rounded-3xl border border-blue-100 bg-white p-2 shadow-2xl">

             

              <div className="p-6">
                <RegistrationForm />
              </div>

            </div>

          </div>

        </div>
      </div>
    </main>
  );
}
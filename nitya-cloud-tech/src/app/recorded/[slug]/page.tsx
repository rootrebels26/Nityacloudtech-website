"use client";

import { useParams } from "next/navigation";
import { recordedCourses } from "../data/recordedData";
import { useEffect, useMemo, useState } from "react";
import Footer from "@/Components/Footer";
import RecordedCourseHeader from "../components/RecordedCourseHeader";
import RecordedPricingCard from "../components/RecordedPricingCard";
import RecordedAccessGate from "../components/RecordedAccessGate";
import RecordedAccessTopBar from "../components/RecordedAccessTopBar";
import RecordedLectureSidebar from "../components/RecordedLectureSideBar";
import RecordedVideoSection from "../components/RecordedVideoSection";
import RecordedCourseTabs from "../components/RecordedCourseTabs";
import RecordedCurriculumAccordion from "../components/RecordedCurriculumAccordion";

type ActiveTab = "overview" | "curriculum" | "resources";

export default function RecordedCoursePage() {
  const params = useParams();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;

  const course = recordedCourses.find((c) => c.slug === slug);

  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [checking, setChecking] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedVideoIndex, setSelectedVideoIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");

  const selectedVideo = useMemo(() => {
    if (!course?.videos || course.videos.length === 0) return null;
    return course.videos[selectedVideoIndex] || course.videos[0];
  }, [course, selectedVideoIndex]);

  useEffect(() => {
    if (!course) return;

    const savedEmail = localStorage.getItem(`recorded_access_${course.slug}`);
    if (savedEmail) {
      setEmail(savedEmail);
      setHasAccess(true);
      setOtpSent(true);
      setMessage("Previously verified access found for this course.");
    }
  }, [course]);

  useEffect(() => {
    setSelectedVideoIndex(0);
    setActiveTab("overview");
  }, [course]);

  if (!course) {
    return <div className="pt-20 text-center text-white">Course not found</div>;
  }

  const handleSendOtp = async () => {
    try {
      const normalizedEmail = email.trim().toLowerCase();

      setChecking(true);
      setMessage("");

      if (!normalizedEmail) {
        setMessage("Please enter your registered email.");
        return;
      }

      const res = await fetch("/api/recorded/send_otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          courseSlug: course.slug,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setOtpSent(false);
        setMessage(data?.message || "Failed to send OTP.");
        return;
      }

      setOtpSent(true);
      setMessage("OTP sent to your email successfully.");
    } catch (error) {
      setMessage("Something went wrong while sending OTP.");
    } finally {
      setChecking(false);
    }
  };

  const handleVerifyOtp = async () => {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedOtp = otp.trim();

      setChecking(true);
      setMessage("");

      if (!normalizedEmail) {
        setMessage("Please enter your registered email.");
        return;
      }

      if (!normalizedOtp) {
        setMessage("Please enter the OTP.");
        return;
      }

      const res = await fetch("/api/recorded/verify_otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          courseSlug: course.slug,
          otp: normalizedOtp,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setHasAccess(false);
        setMessage(data?.message || "OTP verification failed.");
        return;
      }

      setHasAccess(true);
      setMessage("Access granted. OTP verified successfully.");
      localStorage.setItem(`recorded_access_${course.slug}`, normalizedEmail);
    } catch (error) {
      setHasAccess(false);
      setMessage("Something went wrong while verifying OTP.");
    } finally {
      setChecking(false);
    }
  };

  const handleRemoveAccess = () => {
    localStorage.removeItem(`recorded_access_${course.slug}`);
    setHasAccess(false);
    setOtpSent(false);
    setOtp("");
    setMessage("Access removed for this device.");
  };

  return (
    <>
      <main className="min-h-screen bg-slate-950 text-white pt-20 pb-24 relative overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-500/20 blur-[120px] rounded-full" />

        <div
          className={`max-w-7xl mx-auto px-6 relative z-10 grid gap-10 ${
            hasAccess ? "lg:grid-cols-1" : "lg:grid-cols-3"
          }`}
        >
          <div className={hasAccess ? "space-y-8" : "lg:col-span-2 space-y-10"}>
            <RecordedCourseHeader
              title={course.title}
              overview={course.overview}
              rating={course.rating}
              students={course.students}
              duration={course.duration}
            />

            {!hasAccess ? (
              <RecordedAccessGate
                slug={course.slug}
                email={email}
                otp={otp}
                otpSent={otpSent}
                checking={checking}
                message={message}
                onEmailChange={setEmail}
                onOtpChange={setOtp}
                onSendOtp={handleSendOtp}
                onVerifyOtp={handleVerifyOtp}
              />
            ) : (
              <>
                <RecordedAccessTopBar
                  whatsappLink={course.whatsappLink}
                  onRemoveAccess={handleRemoveAccess}
                />

                <div className="grid xl:grid-cols-[1.65fr_0.8fr] gap-6 items-start">
                  <RecordedVideoSection
                    email={email}
                    courseSlug={course.slug}
                    selectedVideo={selectedVideo}
                    selectedVideoIndex={selectedVideoIndex}
                    totalVideos={course.videos?.length || 0}
                    level={course.level}
                  />

                  <RecordedLectureSidebar
                    videos={course.videos}
                    selectedVideoIndex={selectedVideoIndex}
                    onSelectVideo={setSelectedVideoIndex}
                  />
                </div>
                <div className="mt-2">
                  <RecordedCourseTabs
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    overview={course.overview}
                    curriculum={course.curriculum}
                  />
                </div>
              </>
            )}

            {!hasAccess && (
              <RecordedCurriculumAccordion
                curriculum={course.curriculum}
                openIndex={openIndex}
                onToggle={(index) =>
                  setOpenIndex(openIndex === index ? null : index)
                }
              />
            )}
          </div>

          {!hasAccess && (
            <RecordedPricingCard
              slug={course.slug}
              price={course.price}
              discountedPrice={course.discountedPrice}
            />
          )}
        </div>
      </main>

      <Footer />
    </>
  );
}

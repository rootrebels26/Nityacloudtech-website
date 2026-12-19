"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, Sparkles, Volume2 } from "lucide-react";

import { useInterviewerVoice } from "@/lib/interviewerVoice";

export type PersonaKey = "alex" | "elena";

export const PERSONAS: Record<
  PersonaKey,
  {
    id: PersonaKey;
    name: string;
    role: string;
    gender: "male" | "female";
    tag: string;
    accentGrad: string;
    haloColor: string;
    skinBase: string;
    skinShadow: string;
    skinHighlight: string;
    hairColor: string;
    hairHighlight: string;
    blazerColor: string;
    blazerLapel: string;
    shirtColor: string;
    tieColor?: string;
    pearlColor?: string;
  }
> = {
  alex: {
    id: "alex",
    name: "Alex Vance",
    role: "Principal Tech Lead",
    gender: "male",
    tag: "Tech Lead • AI Panel",
    accentGrad: "from-cyan-400 via-sky-500 to-blue-600",
    haloColor: "rgba(56, 189, 248, 0.4)",
    skinBase: "#c68a68",
    skinShadow: "#a66848",
    skinHighlight: "#dd9f7d",
    hairColor: "#201612",
    hairHighlight: "#3d2b23",
    blazerColor: "#172554",
    blazerLapel: "#0f172a",
    shirtColor: "#f8fafc",
    tieColor: "#0284c7",
  },
  elena: {
    id: "elena",
    name: "Elena Rostova",
    role: "Engineering Director",
    gender: "female",
    tag: "Director • AI Panel",
    accentGrad: "from-sky-400 via-indigo-500 to-purple-600",
    haloColor: "rgba(168, 85, 247, 0.4)",
    skinBase: "#d29676",
    skinShadow: "#b07254",
    skinHighlight: "#e5ab8c",
    hairColor: "#2b1a11",
    hairHighlight: "#4a2e1e",
    blazerColor: "#1e1b4b",
    blazerLapel: "#0f172a",
    shirtColor: "#f1f5f9",
    pearlColor: "#ffffff",
  },
};

export default function AIAvatar1O({
  isSpeaking,
  isListening,
  isAnalyzing,
  company = "Nitya CloudTech",
  currentQuestionText = "",
  spokenPrompt = "",
  partTitle = "",
  partProgress = "",
  personaKey = "alex",
  onPersonaChange,
  onReplay,
  speakTrigger = 0,
  muted = false,
  rate = 1,
  pitch = 1,
  voiceName = null,
  onSpeakEnd,
  onVoicesLoaded,
}: {
  isSpeaking: boolean;
  isListening: boolean;
  isAnalyzing: boolean;
  company?: string;
  currentQuestionText?: string;
  spokenPrompt?: string;
  partTitle?: string;
  partProgress?: string;
  personaKey?: PersonaKey;
  onPersonaChange?: (next: PersonaKey) => void;
  onReplay?: () => void;
  speakTrigger?: number;
  muted?: boolean;
  rate?: number;
  pitch?: number;
  voiceName?: string | null;
  onSpeakEnd?: () => void;
  onVoicesLoaded?: (names: string[]) => void;
}) {
  const persona = PERSONAS[personaKey] || PERSONAS.alex;
  const isAlex = persona.id === "alex";

  const { speak, stop, voices, speaking: voiceSpeaking } = useInterviewerVoice({
    muted,
    rate,
    pitch,
    voiceName,
    gender: persona.gender,
  });

  useEffect(() => {
    if (voices.length && onVoicesLoaded) {
      onVoicesLoaded(voices.map((v) => v.name));
    }
  }, [voices, onVoicesLoaded]);

  const wasSpeakingRef = React.useRef(false);
  useEffect(() => {
    if (wasSpeakingRef.current && !voiceSpeaking) {
      onSpeakEnd?.();
    }
    wasSpeakingRef.current = voiceSpeaking;
  }, [voiceSpeaking, onSpeakEnd]);

  const textToSpeak = spokenPrompt || currentQuestionText;
  useEffect(() => {
    if (!speakTrigger || !textToSpeak) return;
    speak(textToSpeak);
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speakTrigger, textToSpeak]);

  const activeSpeaking = isSpeaking || voiceSpeaking;

  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      const { innerWidth, innerHeight } = window;
      const nx = (e.clientX / innerWidth - 0.5) * 2;
      const ny = (e.clientY / innerHeight - 0.5) * 2;
      setGaze({
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const handleToggle = () => {
    stop();
    const nextKey: PersonaKey = isAlex ? "elena" : "alex";
    onPersonaChange?.(nextKey);
  };

  const handleAvatarClick = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
      } catch {
        // ignore
      }
    }
    onReplay?.();
  };

  return (
    <div className="relative flex h-full min-h-[340px] w-full select-none items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#0b1220] via-[#07111f] to-[#020617] text-[#FFFFFF]">
      <style>{`
        @keyframes cartoonBreathing {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-3.5px); }
        }
        @keyframes cartoonListeningNod {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          25% { transform: translateY(3.5px) rotate(1.2deg); }
          50% { transform: translateY(0.5px) rotate(0.2deg); }
          75% { transform: translateY(3px) rotate(1deg); }
        }
        @keyframes cartoonAnalyzingTilt {
          0%, 100% { transform: translateY(0px) rotate(-0.5deg); }
          50% { transform: translateY(-2px) rotate(1.2deg); }
        }
        @keyframes cartoonEyeBlink {
          0%, 93%, 100% { transform: scaleY(1); }
          96% { transform: scaleY(0.08); }
        }
        @keyframes cartoonMouthSpeak {
          0%, 100% { transform: scale(1, 0.45); opacity: 0.85; }
          18% { transform: scale(1.15, 1.4); opacity: 1; }
          36% { transform: scale(0.9, 0.6); opacity: 0.9; }
          54% { transform: scale(1.22, 1.7); opacity: 1; }
          72% { transform: scale(1.05, 1.15); opacity: 0.95; }
          88% { transform: scale(0.95, 0.55); opacity: 0.85; }
        }
        @keyframes cartoonEyebrowSpeak {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-2px); }
        }
        @keyframes soundwavePulseRing {
          0% { transform: scale(0.96); opacity: 0.7; }
          50% { transform: scale(1.18); opacity: 0.15; }
          100% { transform: scale(1.32); opacity: 0; }
        }
        .anim-cartoon-head {
          transform-box: view-box;
          transform-origin: 100px 140px;
          animation: cartoonBreathing 4.5s ease-in-out infinite;
        }
        .anim-cartoon-head.listening {
          transform-box: view-box;
          transform-origin: 100px 140px;
          animation: cartoonListeningNod 3.4s ease-in-out infinite;
        }
        .anim-cartoon-head.analyzing {
          transform-box: view-box;
          transform-origin: 100px 140px;
          animation: cartoonAnalyzingTilt 4.2s ease-in-out infinite;
        }
        .anim-cartoon-eyeblink {
          transform-box: fill-box;
          transform-origin: center;
          animation: cartoonEyeBlink 4.2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        .anim-cartoon-mouth-speak {
          transform-box: fill-box;
          transform-origin: center;
          animation: cartoonMouthSpeak 0.28s ease-in-out infinite;
        }
        .anim-cartoon-eyebrow-speak {
          transform-box: fill-box;
          transform-origin: center;
          animation: cartoonEyebrowSpeak 0.6s ease-in-out infinite;
        }
        .anim-wave-ring-1 {
          animation: soundwavePulseRing 1.8s cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
        }
        .anim-wave-ring-2 {
          animation: soundwavePulseRing 1.8s cubic-bezier(0.2, 0.8, 0.4, 1) infinite 0.6s;
        }
      `}</style>

      {/* Atmospheric Background Studio Lighting */}
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute -left-12 -top-12 h-64 w-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="absolute -bottom-12 -right-12 h-64 w-64 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(15,23,42,0.6)_0%,rgba(7,17,31,0.95)_100%)]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#020617]/90 to-transparent" />
      </div>

      {/* Top-Left Interviewer Persona Status Badge */}
      <div className="absolute left-3.5 top-3.5 z-30 flex items-center gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-[#FFFFFF]/15 bg-[#0F172A]/85 px-3 py-1.5 shadow-lg backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <div className="leading-tight">
            <p className="text-[11px] font-bold tracking-tight text-[#FFFFFF]">{persona.name}</p>
            <p className="text-[9px] font-medium text-[#94A3B8]">{persona.role}</p>
          </div>
        </div>
      </div>

      {/* Top-Right Persona Switcher Button (Alex / Elena) */}
      <div className="absolute right-3.5 top-3.5 z-30">
        <button
          type="button"
          onClick={handleToggle}
          title={`Switch Interviewer Persona & Voice (Current: ${persona.name})`}
          className="group flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#FFFFFF]/15 bg-[#0F172A]/85 px-3 py-1.5 text-[11px] font-semibold text-[#E2E8F0] shadow-lg backdrop-blur-md transition-all hover:bg-[#1E293B] hover:text-[#FFFFFF]"
        >
          <RefreshCw className="h-3 w-3 text-cyan-400 transition-transform duration-500 group-hover:rotate-180" />
          <span>{isAlex ? "Alex" : "Elena"}</span>
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
              isAlex ? "bg-cyan-500/20 text-cyan-300" : "bg-purple-500/20 text-purple-300"
            }`}
          >
            {isAlex ? "M" : "F"}
          </span>
        </button>
      </div>

      {/* Main Avatar Graphic Container */}
      <div className="relative z-10 flex flex-col items-center justify-center pb-16 pt-2">
        {activeSpeaking && (
          <>
            <div className="anim-wave-ring-1 pointer-events-none absolute -inset-7 rounded-full border-2 border-cyan-400/40" />
            <div className="anim-wave-ring-2 pointer-events-none absolute -inset-14 rounded-full border border-blue-500/30" />
          </>
        )}

        {isListening && (
          <div className="pointer-events-none absolute -inset-10 animate-pulse rounded-full bg-amber-400/15 blur-2xl" />
        )}

        <div
          onClick={handleAvatarClick}
          title={onReplay ? `Click to hear ${persona.name} speak` : `${persona.name} Interviewer`}
          className={`relative h-44 w-44 rounded-full bg-gradient-to-tr p-1.5 transition-all duration-500 sm:h-52 sm:w-52 ${
            activeSpeaking
              ? "from-cyan-400 via-sky-500 to-blue-600 shadow-[0_0_40px_rgba(56,189,248,0.5)]"
              : isListening
                ? "from-amber-400 via-orange-500 to-amber-600 shadow-[0_0_35px_rgba(251,191,36,0.4)]"
                : isAnalyzing
                  ? "from-purple-400 via-indigo-500 to-cyan-500 shadow-[0_0_35px_rgba(168,85,247,0.4)]"
                  : `${persona.accentGrad} shadow-[0_0_30px_rgba(6,182,212,0.3)]`
          } ${onReplay ? "cursor-pointer hover:scale-[1.02]" : ""}`}
        >
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-[#0F172A] bg-[#070e1a] shadow-inner">
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 50% 38%, ${persona.haloColor} 0%, rgba(7, 14, 26, 0.95) 75%)`,
              }}
            />

            <svg
              className={`anim-cartoon-head h-full w-full object-cover ${
                isListening ? "listening" : isAnalyzing ? "analyzing" : ""
              }`}
              viewBox="0 0 200 200"
              xmlns="http://www.w3.org/2000/svg"
              style={{ filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.6))" }}
            >
              <defs>
                <radialGradient id="faceGrad1O" cx="48%" cy="40%" r="55%">
                  <stop offset="0%" stopColor={persona.skinHighlight} />
                  <stop offset="65%" stopColor={persona.skinBase} />
                  <stop offset="100%" stopColor={persona.skinShadow} />
                </radialGradient>
                <linearGradient id="hairGrad1O" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={persona.hairHighlight} />
                  <stop offset="50%" stopColor={persona.hairColor} />
                  <stop offset="100%" stopColor="#0c0705" />
                </linearGradient>
                <linearGradient id="suitGrad1O" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor={persona.blazerColor} />
                  <stop offset="100%" stopColor={persona.blazerLapel} />
                </linearGradient>
                <linearGradient id="shirtGrad1O" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="100%" stopColor="#cbd5e1" />
                </linearGradient>
                <linearGradient id="tieGrad1O" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0369a1" />
                </linearGradient>
                <linearGradient id="eyeGloss1O" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#2563eb" />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
              </defs>

              <g id="shoulders-torso">
                <path
                  d="M25 200 C30 155, 60 135, 100 135 C140 135, 170 155, 175 200 Z"
                  fill="url(#suitGrad1O)"
                />
                <path
                  d="M72 136 L100 162 L128 136 L118 126 L100 134 L82 126 Z"
                  fill="url(#shirtGrad1O)"
                />
                <path d="M86 128 L100 152 L114 128 Z" fill="#e2e8f0" />

                {isAlex ? (
                  <g id="alex-tie">
                    <path
                      d="M94 136 L106 136 L108 144 L100 148 L92 144 Z"
                      fill="url(#tieGrad1O)"
                    />
                    <path
                      d="M95 146 L105 146 L108 190 L100 200 L92 190 Z"
                      fill="url(#tieGrad1O)"
                    />
                    <path d="M97 148 L99 188" stroke="rgba(255,255,255,0.3)" strokeWidth="1" />
                  </g>
                ) : (
                  <g id="elena-pearls">
                    <circle cx="88" cy="142" r="2.6" fill="#ffffff" />
                    <circle cx="94" cy="146" r="2.8" fill="#ffffff" />
                    <circle cx="100" cy="148" r="3.2" fill="#ffffff" />
                    <circle cx="106" cy="146" r="2.8" fill="#ffffff" />
                    <circle cx="112" cy="142" r="2.6" fill="#ffffff" />
                  </g>
                )}

                <path
                  d="M32 200 C38 160, 68 136, 88 136 L98 178 L78 200 Z"
                  fill="url(#suitGrad1O)"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
                <path
                  d="M168 200 C162 160, 132 136, 112 136 L102 178 L122 200 Z"
                  fill="url(#suitGrad1O)"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
              </g>

              <g id="hair-back">
                {isAlex ? (
                  <>
                    <ellipse cx="100" cy="85" rx="44" ry="48" fill="url(#hairGrad1O)" />
                    <circle cx="68" cy="88" r="18" fill="url(#hairGrad1O)" />
                    <circle cx="132" cy="88" r="18" fill="url(#hairGrad1O)" />
                  </>
                ) : (
                  <>
                    <ellipse cx="100" cy="86" rx="46" ry="52" fill="url(#hairGrad1O)" />
                    <ellipse cx="60" cy="115" rx="20" ry="38" fill="url(#hairGrad1O)" />
                    <ellipse cx="140" cy="115" rx="20" ry="38" fill="url(#hairGrad1O)" />
                    <circle cx="56" cy="146" r="16" fill="url(#hairGrad1O)" />
                    <circle cx="144" cy="146" r="16" fill="url(#hairGrad1O)" />
                  </>
                )}
              </g>

              <g id="neck">
                <rect x="86" y="108" width="28" height="32" rx="4" fill={persona.skinShadow} />
                <rect x="88" y="112" width="24" height="26" rx="3" fill="url(#faceGrad1O)" />
              </g>

              <g id="head-base">
                <ellipse cx="100" cy="90" rx="35" ry="42" fill="url(#faceGrad1O)" />
                <ellipse cx="64" cy="90" rx="5.5" ry="8.5" fill={persona.skinBase} />
                <ellipse cx="64" cy="90" rx="3" ry="5" fill={persona.skinShadow} />
                <ellipse cx="136" cy="90" rx="5.5" ry="8.5" fill={persona.skinBase} />
                <ellipse cx="136" cy="90" rx="3" ry="5" fill={persona.skinShadow} />
                <ellipse cx="76" cy="96" rx="8" ry="4" fill="#fb7185" opacity="0.18" />
                <ellipse cx="124" cy="96" rx="8" ry="4" fill="#fb7185" opacity="0.18" />
              </g>

              <g id="eyes-group" className="anim-cartoon-eyeblink">
                <ellipse cx="85" cy="86" rx="6.5" ry="7.5" fill="#ffffff" />
                <ellipse cx="115" cy="86" rx="6.5" ry="7.5" fill="#ffffff" />
                <ellipse
                  cx={85 + gaze.x * 1.8}
                  cy={86 + gaze.y * 1.4}
                  rx="4.2"
                  ry="4.8"
                  fill="url(#eyeGloss1O)"
                />
                <ellipse
                  cx={115 + gaze.x * 1.8}
                  cy={86 + gaze.y * 1.4}
                  rx="4.2"
                  ry="4.8"
                  fill="url(#eyeGloss1O)"
                />
                <circle cx={85 + gaze.x * 1.8} cy={86 + gaze.y * 1.4} r="2.2" fill="#000000" />
                <circle cx={115 + gaze.x * 1.8} cy={86 + gaze.y * 1.4} r="2.2" fill="#000000" />
                <circle cx={83.5 + gaze.x * 1.2} cy={84 + gaze.y * 1.0} r="1.3" fill="#ffffff" />
                <circle cx={86.5 + gaze.x * 1.2} cy={87.5 + gaze.y * 1.0} r="0.7" fill="#ffffff" />
                <circle cx={113.5 + gaze.x * 1.2} cy={84 + gaze.y * 1.0} r="1.3" fill="#ffffff" />
                <circle cx={116.5 + gaze.x * 1.2} cy={87.5 + gaze.y * 1.0} r="0.7" fill="#ffffff" />
                <path
                  d="M78 83 Q85 79 92 83"
                  stroke={persona.hairColor}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d="M108 83 Q115 79 122 83"
                  stroke={persona.hairColor}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  fill="none"
                />
              </g>

              <g id="eyebrows" className={activeSpeaking ? "anim-cartoon-eyebrow-speak" : ""}>
                <path
                  d={
                    activeSpeaking
                      ? "M78 77 Q85 71 92 76"
                      : isListening
                        ? "M78 78 Q85 74 92 78"
                        : "M78 78 Q85 73 92 77"
                  }
                  stroke={persona.hairColor}
                  strokeWidth={isAlex ? "2.8" : "2.0"}
                  strokeLinecap="round"
                  fill="none"
                />
                <path
                  d={
                    activeSpeaking
                      ? "M108 76 Q115 71 122 77"
                      : isListening
                        ? "M108 78 Q115 74 122 78"
                        : "M108 77 Q115 73 122 78"
                  }
                  stroke={persona.hairColor}
                  strokeWidth={isAlex ? "2.8" : "2.0"}
                  strokeLinecap="round"
                  fill="none"
                />
              </g>

              <g id="nose">
                <path
                  d="M99 87 L97.5 96 Q100 98.5 102.5 96"
                  stroke={persona.skinShadow}
                  strokeWidth="2.0"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
                <circle cx="100" cy="94" r="1.2" fill={persona.skinHighlight} opacity="0.8" />
              </g>

              <g id="mouth-group">
                {activeSpeaking ? (
                  <g className="anim-cartoon-mouth-speak">
                    <ellipse cx="100" cy="107" rx="8.5" ry="6.5" fill="#4a0e10" />
                    <path
                      d="M94 104 Q100 106 106 104"
                      fill="none"
                      stroke="#f8fafc"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <ellipse cx="100" cy="109" rx="5" ry="3" fill="#e11d48" opacity="0.85" />
                    <ellipse
                      cx="100"
                      cy="107"
                      rx="9"
                      ry="7"
                      fill="none"
                      stroke="#881337"
                      strokeWidth="1.4"
                    />
                  </g>
                ) : (
                  <g id="smile-neutral">
                    <path
                      d="M92 105 Q100 113 108 105"
                      stroke="#881337"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <circle cx="91.5" cy="104.5" r="0.8" fill="#881337" />
                    <circle cx="108.5" cy="104.5" r="0.8" fill="#881337" />
                  </g>
                )}
              </g>

              <g id="hair-front">
                {isAlex ? (
                  <>
                    <path
                      d="M64 80 C62 52, 78 38, 100 38 C122 38, 138 52, 136 80 C128 65, 115 56, 100 56 C85 56, 72 65, 64 80 Z"
                      fill="url(#hairGrad1O)"
                    />
                    <path
                      d="M80 50 Q96 42 112 46"
                      stroke={persona.hairHighlight}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M88 56 Q100 48 116 52"
                      stroke={persona.hairHighlight}
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <circle cx="67" cy="74" r="9" fill="url(#hairGrad1O)" />
                    <circle cx="133" cy="74" r="9" fill="url(#hairGrad1O)" />
                  </>
                ) : (
                  <>
                    <path
                      d="M62 82 C60 50, 78 36, 100 36 C124 36, 138 50, 138 82 C126 62, 114 52, 98 52 C80 52, 68 62, 62 82 Z"
                      fill="url(#hairGrad1O)"
                    />
                    <path
                      d="M76 60 Q88 44 104 46"
                      stroke={persona.hairHighlight}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M96 50 Q112 44 126 56"
                      stroke={persona.hairHighlight}
                      strokeWidth="2.0"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <ellipse cx="68" cy="74" rx="14" ry="16" fill="url(#hairGrad1O)" />
                    <ellipse cx="132" cy="74" rx="14" ry="16" fill="url(#hairGrad1O)" />
                  </>
                )}
              </g>

              <ellipse
                cx="100"
                cy="100"
                rx="98"
                ry="98"
                fill="none"
                stroke="url(#faceGrad1O)"
                strokeWidth="1.5"
                opacity="0.3"
              />
            </svg>

            {activeSpeaking && (
              <div className="absolute inset-x-0 bottom-2.5 mx-auto flex max-w-[130px] items-center justify-center gap-1.5 rounded-full border border-cyan-500/30 bg-[#020617]/80 px-3 py-1.5 shadow-lg backdrop-blur-md">
                <span className="h-2 w-1 animate-bounce rounded-full bg-cyan-400 [animation-delay:-0.3s]" />
                <span className="h-4 w-1 animate-bounce rounded-full bg-sky-300 [animation-delay:-0.15s]" />
                <span className="h-5 w-1 animate-bounce rounded-full bg-blue-400" />
                <span className="h-3 w-1 animate-bounce rounded-full bg-sky-300 [animation-delay:-0.15s]" />
                <span className="h-2 w-1 animate-bounce rounded-full bg-cyan-400 [animation-delay:-0.3s]" />
              </div>
            )}
          </div>

          {/* Status Badge Pin */}
          <div className="absolute inset-x-0 -bottom-3 z-20 flex justify-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider shadow-xl backdrop-blur-xl ${
                activeSpeaking
                  ? "border-sky-400/60 bg-sky-500/25 text-sky-200 shadow-sky-500/20"
                  : isListening
                    ? "border-amber-400/60 bg-amber-500/25 text-amber-200 shadow-amber-500/20"
                    : isAnalyzing
                      ? "border-purple-400/60 bg-purple-500/25 text-purple-200 shadow-purple-500/20"
                      : "border-emerald-400/60 bg-emerald-500/25 text-emerald-200 shadow-emerald-500/20"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  activeSpeaking
                    ? "animate-ping bg-sky-400"
                    : isListening
                      ? "animate-pulse bg-amber-400"
                      : isAnalyzing
                        ? "animate-spin bg-purple-400"
                        : "bg-emerald-400"
                }`}
              />
              <span>
                {activeSpeaking
                  ? "Speaking..."
                  : isListening
                    ? "Listening..."
                    : isAnalyzing
                      ? "Analyzing..."
                      : "Online"}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Lower-Third Subtitle Glassmorphism Banner */}
      <div className="absolute inset-x-3 bottom-3 z-20 sm:inset-x-4 sm:bottom-4">
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#FFFFFF]/10 bg-[#0b1220]/85 p-3 shadow-2xl backdrop-blur-xl sm:p-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-700 text-[#FFFFFF] shadow-md shadow-cyan-500/20">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="max-w-xl space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#FFFFFF]">{persona.name}</span>
                <span className="text-[10px] font-medium text-cyan-300/80">
                  {partTitle && partProgress
                    ? `${partTitle} (${partProgress}) • ${company} Board`
                    : `${company} Interview Board • Nitya AI`}
                </span>
              </div>
              <p className="line-clamp-3 text-xs font-medium leading-relaxed text-[#E2E8F0] sm:text-sm">
                {spokenPrompt || currentQuestionText || "Waiting for interview to begin..."}
              </p>
            </div>
          </div>

          {onReplay && (
            <button
              type="button"
              onClick={handleAvatarClick}
              title="Replay Spoken Question"
              className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#334155] bg-[#1E293B]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#CBD5E1] transition-all hover:border-cyan-400 hover:text-cyan-300"
            >
              <Volume2 className="h-3.5 w-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

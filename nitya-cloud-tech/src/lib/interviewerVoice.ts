"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AvatarState =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "waiting"
  | "success"
  | "error";

type Options = {
  muted?: boolean;
  rate?: number;
  pitch?: number;
  voiceName?: string | null;
  gender?: "male" | "female";
};

export const FEMALE_VOICE_HINTS =
  /zira|hazel|susan|heera|neerja|aria|jenny|sonia|libby|natasha|samantha|karen|moira|tessa|veena|fiona|victoria|female|woman|google us english/i;
export const MALE_VOICE_HINTS =
  /david|mark|george|ravi|prabhat|ryan|guy|christopher|eric|daniel|alex|rishi|thomas|oliver|male|man/i;

export function isFemaleVoiceName(name: string): boolean {
  return FEMALE_VOICE_HINTS.test(name) && !MALE_VOICE_HINTS.test(name);
}

function pickPreferredVoice(
  available: SpeechSynthesisVoice[],
  voiceName?: string | null,
  gender: "male" | "female" = "male",
): { voice: SpeechSynthesisVoice | undefined; matchedGender: boolean } {
  if (!available.length) return { voice: undefined, matchedGender: false };

  if (voiceName && !isFemaleVoiceName(voiceName)) {
    const exact = available.find((v) => v.name === voiceName);
    if (exact) return { voice: exact, matchedGender: true };
  }

  const enVoices = available.filter((v) => /^en/i.test(v.lang));
  const pool = enVoices.length ? enVoices : available;

  // Always prefer male ("boy") voice only
  const maleMatches = pool.filter(
    (v) => MALE_VOICE_HINTS.test(v.name) && !FEMALE_VOICE_HINTS.test(v.name),
  );
  if (maleMatches.length) {
    const preferred =
      maleMatches.find((v) => /en-IN/i.test(v.lang)) ||
      maleMatches.find((v) => /en-GB/i.test(v.lang)) ||
      maleMatches.find((v) => /en-US/i.test(v.lang)) ||
      maleMatches[0];
    return { voice: preferred, matchedGender: true };
  }

  const nonFemalePool = pool.filter((v) => !isFemaleVoiceName(v.name));
  const safePool = nonFemalePool.length ? nonFemalePool : pool;
  const fallback =
    safePool.find((v) => /en-IN/i.test(v.lang)) ||
    safePool.find((v) => /en-GB/i.test(v.lang)) ||
    safePool.find((v) => /en/i.test(v.lang)) ||
    safePool[0];
  return { voice: fallback, matchedGender: false };
}

/**
 * Browser-native interviewer voice (Web Speech Synthesis).
 *
 * No paid TTS is used. `onboundary` fires per word in Chrome/Edge and is used as
 * an approximate syllable cadence trigger for mouth movement. Browsers that do
 * not emit boundary events fall back to a gentle procedural cadence while
 * `speaking` is true. This is approximate speech animation, not phoneme lip-sync.
 */
export function useInterviewerVoice({
  muted,
  rate = 1,
  pitch = 1,
  voiceName,
  gender,
}: Options) {
  const [supported] = useState(() =>
    typeof window !== "undefined" && "speechSynthesis" in window,
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    typeof window !== "undefined" && "speechSynthesis" in window
      ? window.speechSynthesis.getVoices()
      : [],
  );
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const pulseRef = useRef(0);

  useEffect(() => {
    if (!supported) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length) setVoices(list);
    };
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, [supported]);

  const stop = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setPaused(false);
  }, []);

  const pause = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setPaused(true);
    }
  }, []);

  const resume = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setPaused(false);
    }
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!text?.trim() || muted || !supported) return;

      // Prevent overlapping utterances before starting a new question.
      window.speechSynthesis.cancel();
      setPaused(false);

      const liveVoices = voices.length ? voices : window.speechSynthesis.getVoices();
      const { voice: preferred, matchedGender } = pickPreferredVoice(
        liveVoices,
        voiceName,
        gender,
      );

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.max(0.6, Math.min(1.6, rate));
      // If browser has no distinct voice for the selected gender, apply a subtle natural pitch offset
      const effectivePitch =
        !voiceName && gender && !matchedGender && Math.abs(pitch - 1) < 0.01
          ? gender === "female"
            ? 1.14
            : 0.88
          : pitch;
      utterance.pitch = Math.max(0.6, Math.min(1.6, effectivePitch));
      utterance.lang = "en-IN";

      if (preferred) {
        utterance.voice = preferred;
        utterance.lang = preferred.lang;
      }

      utterance.onstart = () => {
        setSpeaking(true);
        setPaused(false);
      };
      utterance.onend = () => {
        setSpeaking(false);
        setPaused(false);
      };
      utterance.onerror = () => {
        setSpeaking(false);
        setPaused(false);
      };
      utterance.onboundary = (event) => {
        pulseRef.current = Math.min(1, pulseRef.current + 0.35 + (event.charLength ?? 3) / 24);
      };

      window.speechSynthesis.speak(utterance);
    },
    [gender, muted, pitch, rate, supported, voiceName, voices],
  );

  useEffect(() => () => stop(), [stop]);

  return { supported, voices, speaking, paused, speak, pause, resume, stop, pulseRef };
}

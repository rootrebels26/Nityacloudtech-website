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
};

/**
 * Browser-native interviewer voice (Web Speech Synthesis).
 *
 * No paid TTS is used. `onboundary` fires per word in Chrome/Edge and is used as
 * an approximate syllable cadence trigger for mouth movement. Browsers that do
 * not emit boundary events fall back to a gentle procedural cadence while
 * `speaking` is true. This is approximate speech animation, not phoneme lip-sync.
 */
export function useInterviewerVoice({ muted, rate = 1, pitch = 1, voiceName }: Options) {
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

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.max(0.6, Math.min(1.6, rate));
      utterance.pitch = Math.max(0.6, Math.min(1.6, pitch));
      utterance.lang = "en-IN";

      const preferred =
        (voiceName && voices.find((v) => v.name === voiceName)) ||
        voices.find((v) => /en-IN/i.test(v.lang)) ||
        voices.find((v) => /en-GB/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang));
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
    [muted, pitch, rate, supported, voiceName, voices],
  );

  useEffect(() => () => stop(), [stop]);

  return { supported, voices, speaking, paused, speak, pause, resume, stop, pulseRef };
}

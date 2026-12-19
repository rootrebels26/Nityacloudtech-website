"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

import { type AvatarState, useInterviewerVoice } from "@/lib/interviewerVoice";

type Props = {
  text: string;
  speakTrigger?: number;
  state: AvatarState;
  muted?: boolean;
  rate?: number;
  pitch?: number;
  voiceName?: string | null;
  gender?: "male" | "female";
  onSpeakEnd?: () => void;
  onVoicesLoaded?: (names: string[]) => void;
};

/**
 * Lightweight browser-rendered 3D interviewer (with CSS/SVG fallback when WebGL
 * is unavailable). Zero external avatar APIs or GPU server rendering.
 *
 * Speech mouth movement uses browser SpeechSynthesis events (`onboundary` +
 * speaking state) for natural approximate articulation, returning cleanly to a
 * neutral closed-mouth expression when idle/listening/thinking.
 */
export default function Interviewer3D({
  text,
  speakTrigger = 0,
  state,
  muted = false,
  rate = 1,
  pitch = 1,
  voiceName = null,
  gender = "male",
  onSpeakEnd,
  onVoicesLoaded,
}: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<AvatarState>(state);
  const speakingRef = useRef(false);
  const pausedRef = useRef(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const { supported, voices, speaking, paused, speak, pause, resume, stop, pulseRef } =
    useInterviewerVoice({
      muted,
      rate,
      pitch,
      voiceName,
      gender,
    });

  useEffect(() => {
    if (voices.length && onVoicesLoaded) {
      onVoicesLoaded(
        voices.filter((v) => /^en/i.test(v.lang)).map((v) => v.name),
      );
    }
  }, [onVoicesLoaded, voices]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    speakingRef.current = speaking;
    pausedRef.current = paused;
  }, [paused, speaking]);

  useEffect(() => {
    if (!text) {
      stop();
      return;
    }
    speak(text);
  }, [speak, speakTrigger, stop, text]);

  useEffect(() => {
    if (!speaking && state === "speaking") {
      onSpeakEnd?.();
    }
  }, [onSpeakEnd, speaking, state]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      // Fallback handled cleanly in JSX via webglFailed state on error.
      setTimeout(() => setWebglFailed(true), 0);
      return;
    }

    const width = mount.clientWidth || 480;
    const height = mount.clientHeight || 380;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 3.15);
    camera.lookAt(0, 1.3, 0);

    scene.add(new THREE.HemisphereLight(0xdff1ff, 0x1a2233, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(2.2, 3.4, 2.6);
    key.castShadow = true;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.7);
    rim.position.set(-2.4, 1.8, -2);
    scene.add(rim);

    const skin = new THREE.MeshStandardMaterial({ color: 0xe0b090, roughness: 0.72, metalness: 0.02 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x241b16, roughness: 0.85 });
    const shirt = new THREE.MeshStandardMaterial({ color: 0x1f2b3d, roughness: 0.65 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const iris = new THREE.MeshStandardMaterial({ color: 0x2b4a63, roughness: 0.3 });
    const lip = new THREE.MeshStandardMaterial({ color: 0xa8604f, roughness: 0.55 });
    const cavityMat = new THREE.MeshStandardMaterial({ color: 0x3b1816, roughness: 0.9 });
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });

    const person = new THREE.Group();
    scene.add(person);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 0.75, 8, 24), shirt);
    torso.position.set(0, 0.28, 0);
    torso.scale.set(1.35, 1, 0.75);
    person.add(torso);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.3), white);
    collar.position.set(0, 0.92, 0.02);
    person.add(collar);

    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.05), tieMat);
    tie.position.set(0, 0.72, 0.36);
    person.add(tie);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.26, 20), skin);
    neck.position.set(0, 1.07, 0);
    person.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 1.36, 0);
    person.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.245, 48, 48), skin);
    skull.scale.set(0.94, 1.08, 0.92);
    skull.castShadow = true;
    head.add(skull);

    [-0.228, 0.228].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), skin);
      ear.scale.set(0.55, 1.15, 0.75);
      ear.position.set(ex, 0.0, 0);
      head.add(ear);
    });

    const jaw = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 32, 24, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48),
      skin,
    );
    jaw.position.set(0, -0.045, 0.01);
    head.add(jaw);

    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.253, 40, 32, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hair,
    );
    hairCap.position.y = 0.03;
    hairCap.scale.set(0.99, 1.05, 0.99);
    head.add(hairCap);

    const buildEye = (x: number) => {
      const group = new THREE.Group();
      group.position.set(x, 0.035, 0.205);

      const whiteBall = new THREE.Mesh(new THREE.SphereGeometry(0.043, 24, 24), white);
      group.add(whiteBall);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 16), iris);
      pupil.position.set(0, 0, 0.036);
      group.add(pupil);

      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), skin);
      lid.position.y = 0.03;
      lid.scale.y = 1;
      group.add(lid);

      head.add(group);
      return { group, pupil, lid };
    };

    const leftEye = buildEye(-0.085);
    const rightEye = buildEye(0.085);

    const browGeo = new THREE.BoxGeometry(0.085, 0.014, 0.02);
    const leftBrow = new THREE.Mesh(browGeo, hair);
    leftBrow.position.set(-0.085, 0.105, 0.215);
    head.add(leftBrow);
    const rightBrow = new THREE.Mesh(browGeo, hair);
    rightBrow.position.set(0.085, 0.105, 0.215);
    head.add(rightBrow);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.075, 18), skin);
    nose.position.set(0, -0.015, 0.235);
    nose.rotation.x = Math.PI / 2.1;
    head.add(nose);

    const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.046, 20, 14), cavityMat);
    mouthCavity.position.set(0, -0.105, 0.202);
    mouthCavity.scale.set(0.95, 0.12, 0.35);
    head.add(mouthCavity);

    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), lip);
    mouth.position.set(0, -0.105, 0.212);
    mouth.scale.set(1, 0.18, 0.4);
    head.add(mouth);

    const target = { headX: 0, headY: 0, headZ: 0, browY: 0, mouthOpen: 0.18, gazeY: 0 };
    let raf = 0;
    let blinkAt = performance.now() + 2000;
    let blinking = false;
    const clock = new THREE.Clock();
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      const now = performance.now();
      const current = stateRef.current;

      // Subtle idle breathing & natural head movement
      target.headY = Math.sin(t * 0.5) * 0.06;
      target.headX = Math.sin(t * 0.35) * 0.025;
      target.headZ = Math.sin(t * 0.28) * 0.015;
      person.position.y = Math.sin(t * 0.9) * 0.01;
      target.gazeY = 0;
      target.browY = 0;

      if (current === "thinking") {
        target.headZ = -0.13;
        target.headY = 0.1;
        target.gazeY = 0.3;
        target.browY = 0.01;
      } else if (current === "listening") {
        target.headX = -0.05;
        target.gazeY = 0.08;
        target.browY = 0.006;
      } else if (current === "speaking") {
        target.gazeY = 0.04;
        target.browY = 0.004;
      } else if (current === "success") {
        target.browY = 0.014;
        target.headX = -0.04;
      } else if (current === "error") {
        target.browY = -0.012;
        target.headX = 0.07;
      }

      // Gentle mouth cadence during speech (never overly rapid jitter), returns to neutral when done
      const activelySpeaking = (speakingRef.current && !pausedRef.current) || current === "speaking";
      if (activelySpeaking) {
        pulseRef.current = Math.max(0, pulseRef.current - 0.03);
        const rhythm = 0.5 + 0.5 * Math.sin(t * 7.2);
        target.mouthOpen = 0.18 + Math.min(0.38, pulseRef.current * 0.4 + rhythm * 0.18);
      } else {
        target.mouthOpen = current === "success" ? 0.24 : 0.16;
      }

      if (!blinking && now > blinkAt) {
        blinking = true;
        blinkAt = now + 2600 + Math.random() * 3800;
      }
      const lidTargetScale = blinking ? 0.92 : 0.22;
      const lidTargetY = blinking ? 0.002 : 0.036;
      leftEye.lid.scale.y = lerp(leftEye.lid.scale.y, lidTargetScale, 0.45);
      rightEye.lid.scale.y = lerp(rightEye.lid.scale.y, lidTargetScale, 0.45);
      leftEye.lid.position.y = lerp(leftEye.lid.position.y, lidTargetY, 0.45);
      rightEye.lid.position.y = lerp(rightEye.lid.position.y, lidTargetY, 0.45);
      if (blinking && leftEye.lid.scale.y > 0.84) blinking = false;

      head.rotation.x = lerp(head.rotation.x, target.headX, 0.08);
      head.rotation.y = lerp(head.rotation.y, target.headY, 0.08);
      head.rotation.z = lerp(head.rotation.z, target.headZ, 0.08);

      leftBrow.position.y = lerp(leftBrow.position.y, 0.105 + target.browY, 0.14);
      rightBrow.position.y = lerp(rightBrow.position.y, 0.105 + target.browY, 0.14);

      const open = lerp(mouth.scale.y, target.mouthOpen, 0.25);
      mouth.scale.y = open;
      mouthCavity.scale.y = Math.max(0.08, open * 0.9);
      jaw.rotation.x = lerp(jaw.rotation.x, -open * 0.28, 0.25);

      const gazeX = current === "speaking" ? 0 : Math.sin(t * 0.42) * 0.006;
      leftEye.pupil.position.x = lerp(leftEye.pupil.position.x, gazeX, 0.1);
      rightEye.pupil.position.x = lerp(rightEye.pupil.position.x, gazeX, 0.1);
      leftEye.pupil.position.y = lerp(leftEye.pupil.position.y, target.gazeY * 0.02, 0.12);
      rightEye.pupil.position.y = lerp(rightEye.pupil.position.y, target.gazeY * 0.02, 0.12);

      renderer.render(scene, camera);
    };
    tick();

    const onResize = () => {
      const w = mount.clientWidth || width;
      const h = mount.clientHeight || height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const observer = new ResizeObserver(onResize);
    observer.observe(mount);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) material.forEach((m) => m.dispose());
          else material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [pulseRef]);

  const statusLabel: Record<AvatarState, string> = {
    idle: "Ready",
    listening: "Listening",
    thinking: "Evaluating",
    speaking: paused ? "Paused" : "Speaking",
    waiting: "Your turn",
    success: "Complete",
    error: "Connection error",
  };

  return (
    <div className="space-y-2">
      <div
        ref={mountRef}
        className="relative h-[340px] w-full overflow-hidden rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-gradient-to-b from-slate-800 to-slate-950 sm:h-[400px]"
        role="img"
        aria-label={`AI interviewer, ${statusLabel[state]}`}
      >
        {webglFailed ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-200">
            <div
              className={`relative flex h-40 w-40 items-center justify-center rounded-full border-2 ${
                speaking && !paused
                  ? "border-cyan-400 bg-cyan-500/10 shadow-[0_0_24px_rgba(34,211,238,0.28)]"
                  : state === "listening"
                    ? "border-emerald-400 bg-emerald-500/10"
                    : state === "thinking"
                      ? "border-amber-400 bg-amber-500/10"
                      : "border-slate-600 bg-slate-800/70"
              }`}
            >
              <svg viewBox="0 0 120 120" className="h-32 w-32" aria-hidden="true">
                <path d="M22,116 C22,90 42,82 60,82 C78,82 98,90 98,116 Z" fill="#1e293b" />
                <polygon points="55,82 65,82 62,102 58,102" fill="#0284c7" />
                <rect x="52" y="68" width="16" height="18" rx="6" fill="#d9a585" />
                <ellipse cx="60" cy="48" rx="22" ry="26" fill="#e0b090" />
                <path d="M38,44 C38,24 52,18 60,18 C68,18 82,24 82,44 C80,32 70,28 60,28 C50,28 40,32 38,44 Z" fill="#241b16" />
                <circle cx="51" cy="46" r="2.6" fill="#1e293b" />
                <circle cx="69" cy="46" r="2.6" fill="#1e293b" />
                <path d="M46,39 Q51,37 56,39" stroke="#241b16" strokeWidth="2" fill="none" />
                <path d="M64,39 Q69,37 74,39" stroke="#241b16" strokeWidth="2" fill="none" />
                <ellipse
                  cx="60"
                  cy="61"
                  rx="6.5"
                  ry={speaking && !paused ? 4.2 : 1.5}
                  className={speaking && !paused ? "animate-pulse" : ""}
                  fill="#9d4c40"
                />
              </svg>
            </div>
            <p className="text-xs text-slate-300">Stylized 2D Avatar ({statusLabel[state]})</p>
          </div>
        ) : null}

        <span className="pointer-events-none absolute bottom-3 left-4 rounded-full bg-black/40 px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-cyan-200">
          {statusLabel[state]}
        </span>
        {!supported ? (
          <span className="pointer-events-none absolute bottom-3 right-4 text-[10px] text-slate-300">
            Text mode (browser TTS unavailable)
          </span>
        ) : null}
      </div>

      {supported && (speaking || paused) ? (
        <div className="flex flex-wrap gap-2">
          {paused ? (
            <button
              type="button"
              onClick={resume}
              className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-1 text-xs font-medium text-[var(--ui-text)]"
            >
              Resume voice
            </button>
          ) : (
            <button
              type="button"
              onClick={pause}
              className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-1 text-xs font-medium text-[var(--ui-text)]"
            >
              Pause voice
            </button>
          )}
          <button
            type="button"
            onClick={stop}
            className="rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3 py-1 text-xs font-medium text-[var(--ui-danger)]"
          >
            Stop speaking
          </button>
        </div>
      ) : null}
    </div>
  );
}

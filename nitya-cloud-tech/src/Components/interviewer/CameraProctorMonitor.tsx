"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Eye,
  Lock,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";

import { Badge, Button } from "@/Components/ui";

export type PresenceStatus =
  | "off"
  | "initializing"
  | "present"
  | "scanning"
  | "absent"
  | "error";

export type CameraLifecycleStatus =
  | "off"
  | "initializing"
  | "active"
  | "reconnecting"
  | "temporarily_unavailable"
  | "permission_denied"
  | "disconnected"
  | "recovery_failed";

export type MovementLabel =
  | "Steady"
  | "Minor Shift"
  | "High Movement"
  | "Turned Away"
  | "Off-Center"
  | "Too Far"
  | "Too Close"
  | "N/A";

type BrowserFaceDetector = {
  detect: (
    source: HTMLVideoElement | HTMLCanvasElement,
  ) => Promise<{ boundingBox?: DOMRectReadOnly }[]>;
};

export type CameraProctorState = {
  presenceStatus: PresenceStatus;
  cameraStatus?: CameraLifecycleStatus;
  faceCount: number;
  multiPersonDetected: boolean;
  multiPersonWarnings: number;
  positionScore: number;
  movementLabel: MovementLabel;
  engineLabel: string;
  brightnessLabel: "Good" | "Low" | "Dark" | "N/A";
  isFrozen: boolean;
  errorMessage: string | null;
};

type MonitorProps = {
  cameraEnabled: boolean;
  onToggleCamera: (next: boolean) => void;
  freezeGuardEnabled: boolean;
  onToggleFreezeGuard: (next: boolean) => void;
  onStateChange?: (state: CameraProctorState) => void;
  compact?: boolean;
  pipSquare?: boolean;
};

const ABSENCE_THRESHOLD_FRAMES = 5; // ~3.75s (allows webcam auto-exposure warmup) before freezing screen
const DETECT_INTERVAL_MS = 750;
const MAX_RECOVERY_ATTEMPTS = 3;
const RECOVERY_DELAYS_MS = [1000, 2000, 4000];

function classifyCameraError(err: unknown): {
  status: CameraLifecycleStatus;
  message: string;
  retryable: boolean;
} {
  const errName = err instanceof DOMException ? err.name : "";
  if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
    return {
      status: "permission_denied",
      message:
        "Camera permission denied or blocked. Click the camera/lock icon in your browser address bar, allow Camera access, then click Retry Camera.",
      retryable: false,
    };
  }
  if (errName === "SecurityError") {
    return {
      status: "permission_denied",
      message:
        "Camera access blocked by browser security restrictions (requires HTTPS or localhost).",
      retryable: false,
    };
  }
  if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
    return {
      status: "disconnected",
      message:
        "No camera device detected. Connect a webcam and click Retry Camera.",
      retryable: true,
    };
  }
  if (errName === "NotReadableError" || errName === "TrackStartError") {
    return {
      status: "temporarily_unavailable",
      message:
        "Camera hardware is unavailable or being used by another app/tab. Close it and click Retry Camera.",
      retryable: true,
    };
  }
  if (errName === "OverconstrainedError" || errName === "ConstraintNotSatisfiedError") {
    return {
      status: "temporarily_unavailable",
      message:
        "Requested camera configuration is unsupported on this device.",
      retryable: true,
    };
  }
  if (errName === "AbortError") {
    return {
      status: "temporarily_unavailable",
      message: "Camera startup was interrupted. Click Retry Camera.",
      retryable: true,
    };
  }
  return {
    status: "temporarily_unavailable",
    message:
      "Camera access unavailable. Check permissions or hardware, then click Retry Camera.",
    retryable: true,
  };
}

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function isBenignTfliteInfoLog(args: unknown[]): boolean {
  const first = typeof args[0] === "string" ? args[0] : "";
  return (
    first.includes("Created TensorFlow Lite XNNPACK delegate") ||
    first.startsWith("INFO: Created TensorFlow Lite")
  );
}

function runSyncMutedTfliteInfo<T>(fn: () => T): T {
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    if (isBenignTfliteInfoLog(args)) return;
    origError.apply(console, args);
  };
  try {
    return fn();
  } finally {
    console.error = origError;
  }
}

async function runAsyncMutedTfliteInfo<T>(fn: () => Promise<T>): Promise<T> {
  const origError = console.error;
  console.error = (...args: unknown[]) => {
    if (isBenignTfliteInfoLog(args)) return;
    origError.apply(console, args);
  };
  try {
    return await fn();
  } finally {
    console.error = origError;
  }
}

/**
 * Production scalable client-side webcam proctor:
 * 1. Primary engine: MediaPipe `@mediapipe/tasks-vision` BlazeFace WASM (local assets in `/public/mediapipe`)
 *    giving real multi-person counting (`faceCount > 1` alert) and 6-point facial landmarks for posture/movement scoring.
 * 2. Secondary fallback: Chromium `window.FaceDetector` -> Canvas ROI liveness + skin chroma + motion delta.
 * 3. Costs zero server CPU/API tokens; scales across unlimited concurrent students.
 */
export function CameraProctorMonitor({
  cameraEnabled,
  onToggleCamera,
  freezeGuardEnabled,
  onToggleFreezeGuard,
  onStateChange,
  compact = false,
  pipSquare = false,
}: MonitorProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mpCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const missStreakRef = useRef(0);
  const multiStreakRef = useRef(0);
  const prevCenterRef = useRef<{ x: number; y: number } | null>(null);
  const smoothedScoreRef = useRef(88);
  const warningsCountedRef = useRef(false);

  const [presenceStatus, setPresenceStatus] = useState<PresenceStatus>(
    cameraEnabled ? "initializing" : "off",
  );
  const [cameraStatus, setCameraStatus] = useState<CameraLifecycleStatus>(
    cameraEnabled ? "initializing" : "off",
  );
  const [engineLabel, setEngineLabel] = useState("MediaPipe AI");
  const [brightnessLabel, setBrightnessLabel] = useState<"Good" | "Low" | "Dark" | "N/A">("N/A");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [faceCount, setFaceCount] = useState(0);
  const [multiPersonDetected, setMultiPersonDetected] = useState(false);
  const [multiPersonWarnings, setMultiPersonWarnings] = useState(0);
  const [positionScore, setPositionScore] = useState(0);
  const [movementLabel, setMovementLabel] = useState<MovementLabel>("N/A");
  const [retryKey, setRetryKey] = useState(0);
  const [videoDevices, setVideoDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const recoveryAttemptsRef = useRef(0);
  const recoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cameraStatusRef = useRef<CameraLifecycleStatus>(cameraEnabled ? "initializing" : "off");

  useEffect(() => {
    cameraStatusRef.current = cameraStatus;
  }, [cameraStatus]);

  const isFrozen =
    cameraEnabled &&
    freezeGuardEnabled &&
    cameraStatus === "active" &&
    presenceStatus === "absent";

  useEffect(() => {
    onStateChange?.({
      presenceStatus,
      cameraStatus,
      faceCount,
      multiPersonDetected,
      multiPersonWarnings,
      positionScore,
      movementLabel,
      engineLabel,
      brightnessLabel,
      isFrozen,
      errorMessage,
    });
  }, [
    brightnessLabel,
    cameraStatus,
    engineLabel,
    errorMessage,
    faceCount,
    isFrozen,
    movementLabel,
    multiPersonDetected,
    multiPersonWarnings,
    onStateChange,
    positionScore,
    presenceStatus,
  ]);

  const clearOverlay = useCallback(() => {
    const ov = overlayRef.current;
    if (ov) {
      const ctx = ov.getContext("2d");
      ctx?.clearRect(0, 0, ov.width, ov.height);
    }
  }, []);

  const stopTracks = useCallback(() => {
    if (recoveryTimerRef.current) {
      clearTimeout(recoveryTimerRef.current);
      recoveryTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.onmute = null;
        t.onunmute = null;
        t.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    clearOverlay();
    missStreakRef.current = 0;
    multiStreakRef.current = 0;
    prevCenterRef.current = null;
    warningsCountedRef.current = false;
  }, [clearOverlay]);

  useEffect(() => {
    if (!cameraEnabled) {
      stopTracks();
      recoveryAttemptsRef.current = 0;
      const t = setTimeout(() => {
        setPresenceStatus("off");
        setCameraStatus("off");
        setBrightnessLabel("N/A");
        setFaceCount(0);
        setMultiPersonDetected(false);
        setPositionScore(0);
        setMovementLabel("N/A");
        setErrorMessage(null);
      }, 0);
      return () => clearTimeout(t);
    }

    let cancelled = false;
    let mpDetector: {
      detectForVideo: (
        source: HTMLVideoElement | HTMLCanvasElement,
        timestampMs: number,
      ) => {
        detections: Array<{
          boundingBox?: { originX: number; originY: number; width: number; height: number };
          categories?: Array<{ score?: number }>;
          keypoints?: Array<{ x: number; y: number }>;
        }>;
      };
      close: () => void;
    } | null = null;
    let browserDetector: BrowserFaceDetector | null = null;
    let prevSampleLuma: Uint8Array | null = null;

    const queryCameraPermission = async (): Promise<PermissionState | "unknown"> => {
      try {
        if (!navigator.permissions?.query) return "unknown";
        const res = await navigator.permissions.query({ name: "camera" as PermissionName });
        return res.state;
      } catch {
        return "unknown";
      }
    };

    const refreshDevices = async (): Promise<MediaDeviceInfo[]> => {
      try {
        if (!navigator.mediaDevices?.enumerateDevices) return [];
        const devs = await navigator.mediaDevices.enumerateDevices();
        const vids = devs.filter((d) => d.kind === "videoinput");
        if (!cancelled) setVideoDevices(vids);
        return vids;
      } catch {
        return [];
      }
    };

    const attachAndMonitorStream = async (stream: MediaStream) => {
      if (cancelled) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      // Clean up any prior stream before attaching the new one
      if (streamRef.current && streamRef.current !== stream) {
        streamRef.current.getTracks().forEach((t) => {
          t.onended = null;
          t.onmute = null;
          t.onunmute = null;
          t.stop();
        });
      }
      streamRef.current = stream;

      const scheduleRecovery = async (reason: string) => {
        if (cancelled) return;
        if (recoveryTimerRef.current) return;

        const perm = await queryCameraPermission();
        if (cancelled) return;
        if (perm === "denied") {
          setCameraStatus("permission_denied");
          setPresenceStatus("error");
          setErrorMessage(
            "Camera permission was revoked. Allow Camera access in browser settings and click Retry Camera.",
          );
          return;
        }

        const attempt = recoveryAttemptsRef.current;
        if (attempt >= MAX_RECOVERY_ATTEMPTS) {
          const devs = await refreshDevices();
          if (cancelled) return;
          if (devs.length === 0) {
            setCameraStatus("disconnected");
            setPresenceStatus("error");
            setErrorMessage("No camera device detected. Reconnect your webcam and click Retry Camera.");
          } else {
            setCameraStatus("recovery_failed");
            setPresenceStatus("error");
            setErrorMessage(
              `${reason} Automatic recovery failed after ${MAX_RECOVERY_ATTEMPTS} attempts. Click Retry Camera.`,
            );
          }
          return;
        }

        recoveryAttemptsRef.current = attempt + 1;
        const delayMs = RECOVERY_DELAYS_MS[Math.min(attempt, RECOVERY_DELAYS_MS.length - 1)];
        setCameraStatus("reconnecting");
        setPresenceStatus("initializing");
        setErrorMessage(`Camera interrupted (${reason}). Reconnecting (${attempt + 1}/${MAX_RECOVERY_ATTEMPTS})…`);

        recoveryTimerRef.current = setTimeout(() => {
          recoveryTimerRef.current = null;
          if (!cancelled) {
            void acquireStream(true);
          }
        }, delayMs);
      };

      const vTrack = stream.getVideoTracks()[0];
      if (vTrack) {
        let muteRecoveryTimer: ReturnType<typeof setTimeout> | null = null;
        vTrack.onended = () => {
          if (cancelled || streamRef.current !== stream) return;
          void scheduleRecovery("stream ended");
        };
        vTrack.onmute = () => {
          if (cancelled || streamRef.current !== stream) return;
          setCameraStatus("temporarily_unavailable");
          setPresenceStatus("scanning");
          setErrorMessage("Camera feed temporarily paused by browser or hardware.");
          // Browsers can leave a track muted after sleep, device contention, or a
          // transient driver failure without ever firing `ended`. Recover if it
          // does not resume on its own.
          if (muteRecoveryTimer) clearTimeout(muteRecoveryTimer);
          muteRecoveryTimer = setTimeout(() => {
            muteRecoveryTimer = null;
            if (!cancelled && streamRef.current === stream && vTrack.muted) {
              void scheduleRecovery("camera feed stayed paused");
            }
          }, 5000);
        };
        vTrack.onunmute = () => {
          if (cancelled || streamRef.current !== stream) return;
          if (muteRecoveryTimer) clearTimeout(muteRecoveryTimer);
          muteRecoveryTimer = null;
          setCameraStatus("active");
          setErrorMessage(null);
          if (videoRef.current?.paused) {
            void videoRef.current.play().catch(() => {});
          }
        };
      }

      if ("oninactive" in stream) {
        (stream as MediaStream & { oninactive: (() => void) | null }).oninactive = () => {
          if (cancelled || streamRef.current !== stream) return;
          void scheduleRecovery("stream inactive");
        };
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }

      recoveryAttemptsRef.current = 0;
      setCameraStatus("active");
      setPresenceStatus("scanning");
      setErrorMessage(null);
      void refreshDevices();
    };

    const acquireStream = async (isRecovery = false) => {
      if (cancelled) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus("disconnected");
        setPresenceStatus("error");
        setErrorMessage("Camera API is unavailable in this browser.");
        return;
      }

      const perm = await queryCameraPermission();
      if (cancelled) return;
      if (perm === "denied") {
        setCameraStatus("permission_denied");
        setPresenceStatus("error");
        setErrorMessage(
          "Camera permission denied or blocked. Click the camera/lock icon in your browser address bar, allow Camera access, then click Retry Camera.",
        );
        return;
      }

      if (isRecovery) {
        const devs = await refreshDevices();
        if (cancelled) return;
        if (devs.length === 0) {
          setCameraStatus("disconnected");
          setPresenceStatus("error");
          setErrorMessage("No camera device detected. Connect a webcam and click Retry Camera.");
          return;
        }
        setCameraStatus("reconnecting");
      } else {
        setCameraStatus("initializing");
        setPresenceStatus("initializing");
        setErrorMessage(null);
      }

      const preferredVideo: MediaTrackConstraints = selectedDeviceId
        ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
        : { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } };

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: preferredVideo,
          audio: false,
        });
        await attachAndMonitorStream(stream);
      } catch (err) {
        if (cancelled) return;
        const errName = err instanceof DOMException ? err.name : "";
        // Only fall back to bare { video: true } on OverconstrainedError (never re-prompt on NotAllowedError)
        if (errName === "OverconstrainedError" || errName === "ConstraintNotSatisfiedError") {
          try {
            const fallbackStream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
            await attachAndMonitorStream(fallbackStream);
            return;
          } catch (fallbackErr) {
            err = fallbackErr;
          }
        }
        const classified = classifyCameraError(err);
        if (isRecovery && classified.retryable && recoveryAttemptsRef.current < MAX_RECOVERY_ATTEMPTS) {
          const attempt = recoveryAttemptsRef.current;
          recoveryAttemptsRef.current = attempt + 1;
          const delayMs = RECOVERY_DELAYS_MS[Math.min(attempt, RECOVERY_DELAYS_MS.length - 1)];
          setCameraStatus("reconnecting");
          setErrorMessage(`Reconnecting camera (${attempt + 1}/${MAX_RECOVERY_ATTEMPTS})…`);
          recoveryTimerRef.current = setTimeout(() => {
            recoveryTimerRef.current = null;
            if (!cancelled) void acquireStream(true);
          }, delayMs);
          return;
        }
        setCameraStatus(isRecovery ? "recovery_failed" : classified.status);
        setPresenceStatus("error");
        setErrorMessage(classified.message);
        void refreshDevices();
      }
    };

    const initVision = async () => {
      try {
        const mp = await import("@mediapipe/tasks-vision");
        const vision = await mp.FilesetResolver.forVisionTasks("/mediapipe/wasm");
        const created = await runAsyncMutedTfliteInfo(() =>
          mp.FaceDetector.createFromOptions(vision, {
            baseOptions: {
              modelAssetPath: "/mediapipe/blaze_face_short_range.tflite",
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            minDetectionConfidence: 0.65,
          }),
        );
        if (cancelled) {
          created.close();
          return;
        }
        mpDetector = created;
        setEngineLabel("MediaPipe BlazeFace");
      } catch {
        const win = window as unknown as {
          FaceDetector?: new (opts?: {
            fastMode?: boolean;
            maxDetectedFaces?: number;
          }) => BrowserFaceDetector;
        };
        if (typeof win.FaceDetector === "function") {
          try {
            browserDetector = new win.FaceDetector({ fastMode: true, maxDetectedFaces: 5 });
            if (!cancelled) setEngineLabel("Browser FaceDetector");
          } catch {
            browserDetector = null;
          }
        } else if (!cancelled) {
          setEngineLabel("Visual Liveness Sensor");
        }
      }
    };

    void acquireStream(false);
    void initVision();

    const handleDeviceChange = () => {
      if (cancelled) return;
      void refreshDevices().then((devs) => {
        if (cancelled) return;
        const st = cameraStatusRef.current;
        if ((st === "disconnected" || st === "recovery_failed") && devs.length > 0) {
          recoveryAttemptsRef.current = 0;
          void acquireStream(true);
        }
      });
    };

    const handleVisibilityChange = () => {
      if (cancelled || document.visibilityState !== "visible") return;
      const stream = streamRef.current;
      const track = stream?.getVideoTracks()[0];
      if (!stream || !stream.active || !track || track.readyState === "ended") {
        if (cameraStatusRef.current !== "permission_denied") {
          recoveryAttemptsRef.current = 0;
          void acquireStream(true);
        }
      } else if (videoRef.current?.paused) {
        void videoRef.current.play().catch(() => {});
      }
    };

    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const inspectFrame = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      const stream = streamRef.current;
      const track = stream?.getVideoTracks()[0];
      if (
        !video ||
        !stream ||
        !stream.active ||
        !track ||
        track.readyState !== "live" ||
        track.muted ||
        video.readyState < 2 ||
        !video.videoWidth ||
        !video.videoHeight
      ) {
        return;
      }

      const vw = video.videoWidth;
      const vh = video.videoHeight;

      // Keep overlay synced to intrinsic video resolution
      const overlay = overlayRef.current;
      if (overlay && (overlay.width !== vw || overlay.height !== vh)) {
        overlay.width = vw;
        overlay.height = vh;
      }

      // Compute frame brightness + fallback pixel analysis
      const aCanvas =
        analysisCanvasRef.current ??
        (() => {
          const c = document.createElement("canvas");
          c.width = 96;
          c.height = 72;
          analysisCanvasRef.current = c;
          return c;
        })();

      const actx = aCanvas.getContext("2d", { willReadFrequently: true });
      let avgLuma = 100;
      let centerVariance = 400;
      let skinRatio = 0.08;
      let motionDelta = 0;

      if (actx) {
        actx.drawImage(video, 0, 0, aCanvas.width, aCanvas.height);
        const { data } = actx.getImageData(0, 0, aCanvas.width, aCanvas.height);
        const totalPx = aCanvas.width * aCanvas.height;
        const currLuma = new Uint8Array(totalPx);
        let lumaSum = 0;
        let cSum = 0;
        let cSq = 0;
        let cCount = 0;
        let skinPx = 0;
        let diffSum = 0;

        for (let y = 0; y < aCanvas.height; y += 1) {
          const inCenterY = y >= 10 && y <= aCanvas.height - 10;
          for (let x = 0; x < aCanvas.width; x += 1) {
            const p = y * aCanvas.width + x;
            const idx = p * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            currLuma[p] = luma;
            lumaSum += luma;
            if (prevSampleLuma) {
              diffSum += Math.abs(luma - prevSampleLuma[p]);
            }
            if (inCenterY && x >= 18 && x <= aCanvas.width - 18) {
              cSum += luma;
              cSq += luma * luma;
              cCount += 1;
              const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
              const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
              if (luma > 30 && cb >= 76 && cb <= 130 && cr >= 132 && cr <= 176) {
                skinPx += 1;
              }
            }
          }
        }
        avgLuma = lumaSum / Math.max(1, totalPx);
        const cMean = cSum / Math.max(1, cCount);
        centerVariance = Math.max(0, cSq / Math.max(1, cCount) - cMean * cMean);
        skinRatio = skinPx / Math.max(1, cCount);
        if (prevSampleLuma) {
          motionDelta = diffSum / Math.max(1, totalPx);
        }
        prevSampleLuma = currLuma;
      }

      if (avgLuma < 15) setBrightnessLabel("Dark");
      else if (avgLuma < 45) setBrightnessLabel("Low");
      else setBrightnessLabel("Good");

      type NormalizedFace = {
        x: number;
        y: number;
        w: number;
        h: number;
        keypoints?: Array<{ x: number; y: number }>;
      };

      let faces: NormalizedFace[] = [];

      if (mpDetector && avgLuma >= 14) {
        try {
          const mpCanvas =
            mpCanvasRef.current ??
            (() => {
              const c = document.createElement("canvas");
              c.width = 320;
              c.height = 240;
              mpCanvasRef.current = c;
              return c;
            })();
          const mctx = mpCanvas.getContext("2d");
          if (mctx) {
            mctx.drawImage(video, 0, 0, mpCanvas.width, mpCanvas.height);
          }
          const result = runSyncMutedTfliteInfo(() =>
            mpDetector!.detectForVideo(mpCanvas, performance.now()),
          );
          const mw = mpCanvas.width;
          const mh = mpCanvas.height;
          const rawFaces = (result.detections ?? [])
            .map((d) => {
              const bb = d.boundingBox;
              const score = d.categories?.[0]?.score ?? 0;
              if (!bb) return null;
              const aspect = bb.width / Math.max(1, bb.height);
              if (aspect < 0.55 || aspect > 1.55) return null;
              return {
                x: (bb.originX || 0) / mw,
                y: (bb.originY || 0) / mh,
                w: (bb.width || 0) / mw,
                h: (bb.height || 0) / mh,
                score,
                keypoints: d.keypoints,
              };
            })
            .filter((f): f is NonNullable<typeof f> => Boolean(f))
            .sort((a, b) => b.score - a.score);

          // Primary face >= 0.58 confidence & >= 8% frame width; additional faces require >= 0.72 & >= 9% width & non-overlapping
          faces = rawFaces.filter((f, idx) => {
            if (idx === 0) return f.score >= 0.58 && f.w >= 0.08;
            if (f.score < 0.72 || f.w < 0.09) return false;
            const primary = rawFaces[0];
            const ix1 = Math.max(primary.x, f.x);
            const iy1 = Math.max(primary.y, f.y);
            const ix2 = Math.min(primary.x + primary.w, f.x + f.w);
            const iy2 = Math.min(primary.y + primary.h, f.y + f.h);
            const inter = Math.max(0, ix2 - ix1) * Math.max(0, iy2 - iy1);
            const union = primary.w * primary.h + f.w * f.h - inter;
            return union > 0 ? inter / union < 0.4 : true;
          });
        } catch {
          // Safe single-frame degrade if GPU/WASM hiccups
          faces = [];
        }
      } else if (browserDetector && avgLuma >= 14) {
        try {
          const detected = await browserDetector.detect(video);
          faces = detected
            .filter((d) => d.boundingBox && d.boundingBox.width >= vw * 0.06)
            .map((d) => ({
              x: (d.boundingBox!.x || 0) / vw,
              y: (d.boundingBox!.y || 0) / vh,
              w: (d.boundingBox!.width || 0) / vw,
              h: (d.boundingBox!.height || 0) / vh,
            }));
        } catch {
          browserDetector = null;
        }
      } else {
        const presentPx =
          avgLuma >= 18 && centerVariance >= 140 && (skinRatio >= 0.035 || centerVariance >= 520);
        if (presentPx) {
          faces = [{ x: 0.3, y: 0.22, w: 0.4, h: 0.52 }];
        }
      }

      if (cancelled) return;

      // Draw live face reticles onto mirrored overlay canvas
      const octx = overlay?.getContext("2d");
      if (octx && overlay) {
        octx.clearRect(0, 0, overlay.width, overlay.height);
        const isMulti = faces.length > 1;
        for (const f of faces) {
          octx.strokeStyle = isMulti ? "#EF4444" : "#10B981";
          octx.lineWidth = 2.5;
          octx.strokeRect(f.x * vw, f.y * vh, f.w * vw, f.h * vh);
          if (!isMulti && f.keypoints) {
            octx.fillStyle = "#34D399";
            for (const kp of f.keypoints) {
              octx.beginPath();
              octx.arc(kp.x * vw, kp.y * vh, 2.5, 0, Math.PI * 2);
              octx.fill();
            }
          }
        }
      }

      const detectedCount = faces.length;
      setFaceCount(detectedCount);

      // Multi-person detection logic (>1 person)
      if (detectedCount > 1) {
        multiStreakRef.current += 1;
        if (multiStreakRef.current >= 2) {
          setMultiPersonDetected(true);
          if (!warningsCountedRef.current) {
            warningsCountedRef.current = true;
            setMultiPersonWarnings((c) => c + 1);
          }
        }
      } else {
        multiStreakRef.current = 0;
        warningsCountedRef.current = false;
        setMultiPersonDetected(false);
      }

      if (detectedCount === 0) {
        prevCenterRef.current = null;
        missStreakRef.current += 1;
        if (missStreakRef.current >= ABSENCE_THRESHOLD_FRAMES) {
          setPresenceStatus("absent");
          setPositionScore(0);
          setMovementLabel("N/A");
        } else {
          setPresenceStatus((prev) => (prev === "absent" ? "absent" : "scanning"));
        }
        return;
      }

      // Candidate present: compute posture, centering, head alignment & movement stability score (0-100)
      missStreakRef.current = 0;
      setPresenceStatus("present");

      // Pick primary (largest) face
      const primary = faces.reduce((best, cur) => (cur.w * cur.h > best.w * best.h ? cur : best), faces[0]);
      const cx = primary.x + primary.w / 2;
      const cy = primary.y + primary.h / 2;

      // 1. Centering score (0-35)
      const distFromCenter = Math.hypot(cx - 0.5, cy - 0.45);
      const centerPts = clamp(35 - distFromCenter * 85, 8, 35);

      // 2. Camera Distance / Framing score (0-20): ideal face width 16%-42% of frame
      let framingPts = 20;
      let framingHint: MovementLabel = "Steady";
      if (primary.w < 0.14) {
        framingPts = clamp((primary.w / 0.14) * 20, 6, 17);
        framingHint = "Too Far";
      } else if (primary.w > 0.46) {
        framingPts = clamp(20 - (primary.w - 0.46) * 45, 7, 17);
        framingHint = "Too Close";
      }

      // 3. Head yaw/symmetry from eye/nose keypoints (0-25)
      let gazePts = 25;
      if (primary.keypoints && primary.keypoints.length >= 3) {
        const rightEye = primary.keypoints[0];
        const leftEye = primary.keypoints[1];
        const nose = primary.keypoints[2];
        const eyeSpan = Math.max(0.02, Math.abs(leftEye.x - rightEye.x));
        const eyeMidX = (rightEye.x + leftEye.x) / 2;
        const yawOffset = Math.abs(nose.x - eyeMidX) / eyeSpan;
        if (yawOffset > 0.36) {
          gazePts = clamp(25 - (yawOffset - 0.36) * 55, 6, 18);
          framingHint = "Turned Away";
        }
      }

      // 4. Movement Stability score (0-20)
      const prev = prevCenterRef.current;
      const moveDist = prev ? Math.hypot(cx - prev.x, cy - prev.y) : 0;
      prevCenterRef.current = { x: cx, y: cy };

      let stabilityPts = 20;
      if (moveDist > 0.085 || motionDelta > 16) {
        stabilityPts = clamp(20 - moveDist * 140, 4, 13);
        framingHint = "High Movement";
      } else if (moveDist > 0.035 || motionDelta > 9) {
        stabilityPts = 16;
        if (framingHint === "Steady") framingHint = "Minor Shift";
      } else if (distFromCenter > 0.22 && framingHint === "Steady") {
        framingHint = "Off-Center";
      }

      // Multi-person penalty if extra people appear in frame
      const multiPenalty = detectedCount > 1 ? 35 : 0;
      const rawScore = clamp(
        Math.round(centerPts + framingPts + gazePts + stabilityPts - multiPenalty),
        0,
        100,
      );
      smoothedScoreRef.current = Math.round(smoothedScoreRef.current * 0.65 + rawScore * 0.35);

      setPositionScore(smoothedScoreRef.current);
      setMovementLabel(framingHint);
    };

    const timer = setInterval(() => {
      void inspectFrame();
    }, DETECT_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
      navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      mpDetector?.close();
      stopTracks();
    };
  }, [cameraEnabled, retryKey, selectedDeviceId, stopTracks]);

  if (pipSquare) {
    const statusText =
      cameraStatus === "permission_denied"
        ? "Permission denied"
        : cameraStatus === "disconnected"
          ? "Camera disconnected"
          : cameraStatus === "recovery_failed"
            ? "Recovery failed"
            : cameraStatus === "reconnecting"
              ? "Reconnecting…"
              : cameraStatus === "temporarily_unavailable"
                ? "Temporarily unavailable"
                : cameraStatus === "initializing"
                  ? "Initializing…"
                  : multiPersonDetected
                    ? `${faceCount} People!`
                    : isFrozen || presenceStatus === "absent"
                      ? "No candidate"
                      : "Camera active";

    const frameBorderClass =
      multiPersonDetected || isFrozen || presenceStatus === "error"
        ? "border-red-400/80"
        : "border-emerald-400/75";

    return (
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#14151B] p-2.5 text-[#FFFFFF]">
        <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl bg-[#0B0C10]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full -scale-x-100 object-cover ${
              cameraEnabled && presenceStatus !== "error" ? "block" : "hidden"
            }`}
          />
          <canvas
            ref={overlayRef}
            className={`pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover ${
              cameraEnabled && presenceStatus === "present" ? "block" : "hidden"
            }`}
          />

          {/* Soft proctoring guide border inside video */}
          <div
            className={`pointer-events-none absolute inset-2 rounded-xl border-2 transition-colors ${frameBorderClass}`}
          />

          {presenceStatus === "error" ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center">
              <ShieldAlert size={20} className="text-amber-400" />
              <p className="text-[11px] leading-snug text-[#E2E8F0]">{errorMessage}</p>
              {videoDevices.length > 1 ? (
                <select
                  aria-label="Select camera"
                  value={selectedDeviceId}
                  onChange={(e) => {
                    recoveryAttemptsRef.current = 0;
                    setSelectedDeviceId(e.target.value);
                  }}
                  className="max-w-full rounded bg-[#1E2028] px-2 py-1 text-[10px] text-[#E2E8F0] ring-1 ring-white/15"
                >
                  <option value="">Default Camera</option>
                  {videoDevices.map((d, i) => (
                    <option key={d.deviceId || i} value={d.deviceId}>
                      {d.label || `Camera ${i + 1}`}
                    </option>
                  ))}
                </select>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  recoveryAttemptsRef.current = 0;
                  setRetryKey((k) => k + 1);
                }}
                className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/40 transition hover:bg-emerald-500/30"
              >
                Retry Camera
              </button>
            </div>
          ) : null}

          {cameraEnabled && presenceStatus !== "error" ? (
            <div className="pointer-events-none absolute right-3.5 top-3.5 flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide shadow-sm backdrop-blur-md ${
                  multiPersonDetected
                    ? "bg-red-600/90 text-[#FFFFFF]"
                    : "bg-emerald-500/85 text-[#FFFFFF]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    multiPersonDetected ? "animate-ping bg-red-200" : "bg-[#FFFFFF]"
                  }`}
                />
                {multiPersonDetected ? `${faceCount} PEOPLE` : "LIVE"}
              </span>
            </div>
          ) : null}

          {cameraEnabled && isFrozen ? (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-red-950/75 px-3 text-center backdrop-blur-[2px]">
              <Lock size={18} className="mb-1 text-red-300" />
              <p className="text-xs font-semibold text-[#FFFFFF]">No candidate detected</p>
            </div>
          ) : null}
        </div>

        {/* Bottom Status Bar matching compact proctoring card */}
        <div className="mt-2 flex items-center justify-between gap-2 px-1 text-xs">
          <div className="flex items-center gap-1.5 font-medium">
            {multiPersonDetected || isFrozen || presenceStatus === "error" ? (
              <ShieldAlert size={14} className="shrink-0 text-red-400" />
            ) : (
              <ShieldCheck size={14} className="shrink-0 text-emerald-400" />
            )}
            <span
              className={
                multiPersonDetected || isFrozen || presenceStatus === "error"
                  ? "text-red-300"
                  : "text-[#F1F5F9]"
              }
            >
              {statusText}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFreezeGuard(!freezeGuardEnabled)}
              className="text-[11px] font-medium text-[#94A3B8] transition hover:text-[#FFFFFF]"
              title={freezeGuardEnabled ? "Click to disable Freeze Guard" : "Click to enable Freeze Guard"}
            >
              {freezeGuardEnabled ? "proctoring" : "guard off"}
            </button>
            <button
              type="button"
              onClick={() => onToggleCamera(false)}
              className="rounded p-1 text-[#94A3B8] transition hover:bg-red-600/25 hover:text-red-300"
              title="Turn Camera Off"
            >
              <CameraOff size={12} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[var(--ui-radius)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3.5 shadow-sm">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ScanFace size={15} className="text-[var(--ui-brand)]" />
          <span className="text-xs font-semibold text-[var(--ui-text)]">
            AI Camera Observation &amp; Posture
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {multiPersonDetected ? (
            <Badge tone="danger">
              <Users size={11} className="mr-1 inline" /> {faceCount} People Detected!
            </Badge>
          ) : presenceStatus === "present" ? (
            <Badge tone="success">
              <CheckCircle2 size={11} className="mr-1 inline" /> Verified · 1 Person
            </Badge>
          ) : presenceStatus === "absent" ? (
            <Badge tone="danger">
              <Lock size={11} className="mr-1 inline" /> No User · Frozen
            </Badge>
          ) : presenceStatus === "scanning" || presenceStatus === "initializing" ? (
            <Badge tone="warning">Loading Vision AI…</Badge>
          ) : presenceStatus === "error" ? (
            <Badge tone="danger">Camera Blocked</Badge>
          ) : (
            <Badge tone="neutral">Camera Off</Badge>
          )}
        </div>
      </div>

      {/* Multi-person live warning strip */}
      {multiPersonDetected ? (
        <div className="mb-2.5 flex items-center gap-2 rounded-[var(--ui-radius-sm)] border border-red-500/50 bg-red-500/10 px-2.5 py-1.5 text-[11px] font-medium text-red-600 dark:text-red-300">
          <AlertTriangle size={14} className="shrink-0" />
          <span>
            Warning: {faceCount} people visible in camera frame. Keep the interview environment solo.
          </span>
        </div>
      ) : null}

      {/* Live Video + Face Tracking Reticle Canvas */}
      <div
        className={`relative overflow-hidden rounded-[var(--ui-radius-sm)] border ${
          multiPersonDetected || isFrozen
            ? "border-[var(--ui-danger)] ring-2 ring-[var(--ui-danger)]/30"
            : presenceStatus === "present"
              ? "border-emerald-500/50"
              : "border-[var(--ui-border)]"
        } bg-slate-950 ${compact ? "h-36" : "h-48"}`}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full -scale-x-100 object-cover ${
            cameraEnabled && presenceStatus !== "error" ? "block" : "hidden"
          }`}
        />
        <canvas
          ref={overlayRef}
          className={`pointer-events-none absolute inset-0 h-full w-full -scale-x-100 object-cover ${
            cameraEnabled && presenceStatus === "present" ? "block" : "hidden"
          }`}
        />

        {!cameraEnabled ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
            <CameraOff size={22} className="text-slate-500" />
            <p className="text-xs font-medium text-slate-300">Camera turned off by user</p>
            <p className="text-[11px] text-slate-400">
              Enable camera for face count verification, movement posture score &amp; freeze guard.
            </p>
          </div>
        ) : presenceStatus === "error" ? (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 px-4 text-center">
            <ShieldAlert size={20} className="text-amber-400" />
            <p className="text-[11px] text-slate-200">{errorMessage}</p>
          </div>
        ) : null}

        {cameraEnabled && presenceStatus === "present" ? (
          <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300 backdrop-blur-sm">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                multiPersonDetected ? "bg-red-400 animate-ping" : "bg-emerald-400 animate-pulse"
              }`}
            />
            {multiPersonDetected ? `${faceCount} Faces` : `Position: ${positionScore}/100`}
          </div>
        ) : null}

        {cameraEnabled && isFrozen ? (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-red-950/75 px-3 text-center backdrop-blur-[2px]">
            <Lock size={18} className="mb-1 text-red-300" />
            <p className="text-xs font-semibold text-white">No candidate detected in frame</p>
            <p className="text-[10px] text-red-200">Return in front of camera to resume</p>
          </div>
        ) : null}
      </div>

      {/* Real-time Position Score & Movement Bar */}
      {cameraEnabled && presenceStatus === "present" ? (
        <div className="mt-2.5 rounded-[var(--ui-radius-sm)] border border-[var(--ui-border)] bg-[var(--ui-surface-muted)] p-2.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-medium text-[var(--ui-text)]">
              <Activity size={12} className="text-[var(--ui-brand)]" /> Position &amp; Posture Score
            </span>
            <span className="font-semibold text-[var(--ui-text)]">
              {positionScore}/100 ·{" "}
              <span
                className={
                  movementLabel === "Steady" || movementLabel === "Minor Shift"
                    ? "text-emerald-500"
                    : "text-amber-500"
                }
              >
                {movementLabel}
              </span>
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--ui-surface)]">
            <div
              className={`h-full rounded-full transition-all ${
                positionScore >= 75
                  ? "bg-emerald-500"
                  : positionScore >= 50
                    ? "bg-amber-500"
                    : "bg-red-500"
              }`}
              style={{ width: `${positionScore}%` }}
            />
          </div>
        </div>
      ) : null}

      {/* Controls & Telemetry Footer */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 text-[var(--ui-text-muted)]">
          <span className="inline-flex items-center gap-1">
            <Eye size={12} /> {engineLabel}
          </span>
          {cameraEnabled ? <span>· Light: {brightnessLabel}</span> : null}
          {multiPersonWarnings > 0 ? (
            <span className="text-red-500 font-medium">
              · Alerts: {multiPersonWarnings}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleFreezeGuard(!freezeGuardEnabled)}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium transition ${
              freezeGuardEnabled
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                : "border-[var(--ui-border)] bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)]"
            }`}
            title="Freeze interview display automatically if no person is visible"
          >
            <ShieldCheck size={12} />
            Freeze Guard: {freezeGuardEnabled ? "ON" : "OFF"}
          </button>

          <Button
            type="button"
            size="sm"
            variant={cameraEnabled ? "secondary" : "primary"}
            onClick={() => onToggleCamera(!cameraEnabled)}
          >
            {cameraEnabled ? <CameraOff size={13} /> : <Camera size={13} />}
            {cameraEnabled ? "Turn Camera Off" : "Enable Camera"}
          </Button>
        </div>
      </div>
    </div>
  );
}

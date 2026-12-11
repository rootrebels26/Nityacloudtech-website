import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { resolveUserProxyTarget, sanitizeHttpsUrl } from "../src/lib/proxyPaths.ts";

const SRC_ROOT = path.resolve(import.meta.dirname, "..", "src");

test("resolveUserProxyTarget routes AI, student, and course downloads cleanly", () => {
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000/", ["resumes", "12", "ats"], "?job_description=x"),
    "http://127.0.0.1:8000/api/v1/resumes/12/ats?job_description=x",
  );
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000", ["interviews", "5", "heartbeat"], ""),
    "http://127.0.0.1:8000/api/v1/interviews/5/heartbeat",
  );
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000", ["usage"], ""),
    "http://127.0.0.1:8000/api/v1/me/usage",
  );
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000", ["courses", "fabric", "materials", "9"], ""),
    "http://127.0.0.1:8000/api/v1/courses/fabric/materials/9",
  );
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000", ["entitlements"], ""),
    "http://127.0.0.1:8000/api/v1/me/entitlements",
  );
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000", ["chat", "rooms", "3", "messages"], ""),
    "http://127.0.0.1:8000/api/v1/chat/rooms/3/messages",
  );
  assert.equal(
    resolveUserProxyTarget("http://127.0.0.1:8000", ["lms", "batches"], ""),
    "http://127.0.0.1:8000/api/v1/lms/batches",
  );
});

test("resolveUserProxyTarget rejects traversal and unknown endpoints", () => {
  assert.equal(resolveUserProxyTarget("http://127.0.0.1:8000", [], ""), null);
  assert.equal(resolveUserProxyTarget("http://127.0.0.1:8000", ["resumes", "..", "admin"], ""), null);
  assert.equal(resolveUserProxyTarget("http://127.0.0.1:8000", ["admin", "users"], ""), null);
  assert.equal(resolveUserProxyTarget("http://127.0.0.1:8000", ["resumes", "a/b"], ""), null);
});

test("sanitizeHttpsUrl validates Drive links and blocks unsafe protocols or private hosts", () => {
  assert.equal(
    sanitizeHttpsUrl("https://drive.google.com/file/d/1AbCdEfGhIjK/view"),
    "https://drive.google.com/file/d/1AbCdEfGhIjK/view",
  );
  assert.equal(sanitizeHttpsUrl("http://drive.google.com/file/d/1AbCd/view"), null);
  assert.equal(sanitizeHttpsUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeHttpsUrl("https://localhost:8000/secret"), null);
  assert.equal(sanitizeHttpsUrl("https://127.0.0.1/test"), null);
  assert.equal(sanitizeHttpsUrl("https://user:pass@drive.google.com/file"), null);
});

test("core Next.js portal, auth, AI, admin, and BFF proxy routes exist", () => {
  const required = [
    "app/page.tsx",
    "app/login/page.tsx",
    "app/signup/page.tsx",
    "app/forgot-password/page.tsx",
    "app/reset-password/page.tsx",
    "app/dashboard/ai-resume-builder/page.tsx",
    "app/dashboard/interview/page.tsx",
    "app/dashboard/chat/page.tsx",
    "app/dashboard/assignments/page.tsx",
    "app/dashboard/attendance/page.tsx",
    "app/dashboard/notifications/page.tsx",
    "app/dashboard/certificates/page.tsx",
    "app/dashboard/billing/page.tsx",
    "app/dashboard/courses/[slug]/page.tsx",
    "app/admin/(dashboard)/courses/[id]/page.tsx",
    "app/admin/(dashboard)/ai-products/page.tsx",
    "app/admin/(dashboard)/ai-resume-builder/page.tsx",
    "app/admin/(dashboard)/ai-interview-coach/page.tsx",
    "app/admin/(dashboard)/audit-logs/page.tsx",
    "app/admin/(dashboard)/batches/page.tsx",
    "app/admin/(dashboard)/chat/page.tsx",
    "app/admin/(dashboard)/coupons/page.tsx",
    "app/admin/(dashboard)/instructors/page.tsx",
    "app/admin/(dashboard)/interview-templates/page.tsx",
    "app/admin/(dashboard)/testing/page.tsx",
    "app/admin/(dashboard)/monitoring/page.tsx",
    "app/api/chatbot-ai/route.ts",
    "app/api/user/proxy/[...path]/route.ts",
    "app/api/admin/proxy/[...path]/route.ts",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(SRC_ROOT, rel)), `Missing required route file: ${rel}`);
  }
});

test("frontend source has zero Gemini SDK references and UI clearly labels Demo/Local mode", () => {
  const chatbot = fs.readFileSync(path.join(SRC_ROOT, "app/api/chatbot-ai/route.ts"), "utf8");
  assert.ok(!chatbot.includes("GEMINI_API_KEY"));
  assert.ok(!chatbot.includes("@google/generative-ai"));

  const notice = fs.readFileSync(path.join(SRC_ROOT, "Components/ai/ai-status-notice.tsx"), "utf8");
  assert.ok(notice.includes("Demo / Local Mode"));
});

test("unified login page handles student, teacher, and admin cleanly without duplicate admin login form", () => {
  const loginPage = fs.readFileSync(path.join(SRC_ROOT, "app/login/page.tsx"), "utf8");
  assert.ok(loginPage.includes("Student"));
  assert.ok(loginPage.includes("Teacher"));
  assert.ok(loginPage.includes("Admin"));
  assert.ok(loginPage.includes('fetch("/api/session"'));

  const sessionRoute = fs.readFileSync(path.join(SRC_ROOT, "app/api/session/route.ts"), "utf8");
  assert.ok(sessionRoute.includes("ADMIN_COOKIE"));
  assert.ok(sessionRoute.includes("INSTRUCTOR"));

  const adminLoginPage = fs.readFileSync(path.join(SRC_ROOT, "app/admin/login/page.tsx"), "utf8");
  assert.ok(adminLoginPage.includes("redirect("));
  assert.ok(!adminLoginPage.includes("<form"));
});

test("public navbar and homepage omit AI product promos and external AI interviewer links while internal AI routes remain intact", () => {
  const navbar = fs.readFileSync(path.join(SRC_ROOT, "Components/Navbar.tsx"), "utf8");
  assert.ok(!navbar.includes("ai-interview-feature.vercel.app"));
  assert.ok(!navbar.includes("AI Resume Builder"));
  assert.ok(!navbar.includes("AI Interview Coach"));
  assert.ok(navbar.includes("Sign In"));
  assert.ok(navbar.includes("Register"));
  assert.ok(navbar.includes("Book Consultation"));
  assert.ok(navbar.includes("whitespace-nowrap"));

  const canvasShell = fs.readFileSync(path.join(SRC_ROOT, "Components/y2k/Y2KCanvasShell.tsx"), "utf8");
  assert.ok(!canvasShell.includes("y2k-sky-meadow-bg"));
  assert.ok(!canvasShell.includes("max-w-[1200px]"));

  const homepage = fs.readFileSync(path.join(SRC_ROOT, "app/page.tsx"), "utf8");
  assert.ok(!homepage.includes("AiToolsSection"));
  assert.ok(homepage.includes("MentorsAndOutcomesSection"));
  assert.ok(homepage.includes("ProductShowcase3D"));

  const showcase3d = fs.readFileSync(path.join(SRC_ROOT, "Components/ProductShowcase3D.tsx"), "utf8");
  assert.ok(!showcase3d.includes("ai-interview-feature.vercel.app"));
  assert.ok(showcase3d.includes("/dashboard/ai-resume-builder"));
  assert.ok(showcase3d.includes("/dashboard/interview"));

  const footer = fs.readFileSync(path.join(SRC_ROOT, "Components/Footer.tsx"), "utf8");
  assert.ok(!footer.includes("AI Resume Builder"));
  assert.ok(!footer.includes("AI Interview Coach"));
});

test("AI Interview Coach Studio includes conversational UI, camera proctor freeze guard, camera off toggle, and Admin+Student parity", () => {
  const studio = fs.readFileSync(
    path.join(SRC_ROOT, "Components/interviewer/InterviewCoachStudio.tsx"),
    "utf8",
  );
  assert.ok(studio.includes("CameraProctorMonitor"));
  assert.ok(studio.includes("Turn Camera Off"));
  assert.ok(studio.includes("Proctor Display Freeze Active"));
  assert.ok(studio.includes("Analytics & History"));

  const camera = fs.readFileSync(
    path.join(SRC_ROOT, "Components/interviewer/CameraProctorMonitor.tsx"),
    "utf8",
  );
  assert.ok(camera.includes("FaceDetector"));
  assert.ok(camera.includes("@mediapipe/tasks-vision"));
  assert.ok(camera.includes("Position &amp; Posture Score"));
  assert.ok(camera.includes("People Detected!"));
  assert.ok(camera.includes("getUserMedia"));
  assert.ok(camera.includes("Freeze Guard"));
  assert.ok(studio.includes("include_welcome: true"));

  const studentPage = fs.readFileSync(
    path.join(SRC_ROOT, "app/dashboard/interview/page.tsx"),
    "utf8",
  );
  const adminPage = fs.readFileSync(
    path.join(SRC_ROOT, "app/admin/(dashboard)/ai-interview-coach/page.tsx"),
    "utf8",
  );
  assert.ok(studentPage.includes("InterviewCoachStudio"));
  assert.ok(adminPage.includes("InterviewCoachStudio"));
});

test("AI Resume Builder includes Canva font pairings, design studio controls, DOCX theme sync, and deferred pagination", () => {
  const canvaPanel = fs.readFileSync(
    path.join(SRC_ROOT, "Components/ai-resume-builder/engine/CanvaDesignPanel.jsx"),
    "utf8",
  );
  assert.ok(canvaPanel.includes("FONT_PAIRINGS"));
  assert.ok(canvaPanel.includes("Heading Font"));
  assert.ok(canvaPanel.includes("Body Font"));
  assert.ok(canvaPanel.includes("Header Banner Style"));
  assert.ok(canvaPanel.includes("Skill Display Style"));
  assert.ok(canvaPanel.includes("Reset"));

  const canvas = fs.readFileSync(
    path.join(SRC_ROOT, "Components/ai-resume-builder/engine/DynamicResumeCanvas.jsx"),
    "utf8",
  );
  assert.ok(canvas.includes("headerStyleOverride"));
  assert.ok(canvas.includes("skillStyleOverride"));
  assert.ok(canvas.includes("nameScale"));

  const docx = fs.readFileSync(
    path.join(SRC_ROOT, "Components/ai-resume-builder/engine/docxService.js"),
    "utf8",
  );
  assert.ok(docx.includes("normalizeDocxFont"));
  assert.ok(docx.includes("normalizeDocxHex"));

  const a4 = fs.readFileSync(
    path.join(SRC_ROOT, "Components/ai-resume-builder/engine/A4PageSheet.jsx"),
    "utf8",
  );
  assert.ok(a4.includes("React.memo"));

  const resumePage = fs.readFileSync(
    path.join(SRC_ROOT, "app/dashboard/ai-resume-builder/page.tsx"),
    "utf8",
  );
  assert.ok(resumePage.includes("useDeferredValue"));
  assert.ok(resumePage.includes("Quick Font Pairing"));
});

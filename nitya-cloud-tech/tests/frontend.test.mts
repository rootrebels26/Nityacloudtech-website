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

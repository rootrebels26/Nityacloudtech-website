import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Centralize all environment configuration in ../backend/.env (single .env in project).
function loadBackendEnv() {
  const envPath = path.resolve(process.cwd(), "..", "backend", ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadBackendEnv();

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const nextConfig: NextConfig = {
  // Allow building/serving from an alternate output directory. OneDrive can lock
  // individual files inside the default `.next` folder and cause EPERM on rebuild;
  // setting NEXT_DIST_DIR lets us build into a clean folder. Defaults to `.next`.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactCompiler: process.env.NODE_ENV === "production",
  poweredByHeader: false,
  compress: true,
  images: { formats: ["image/avif", "image/webp"] },
  // Pin Turbopack root to nitya-cloud-tech so it stops crawling parent OneDrive
  // directories looking for node_modules/tailwindcss (massive dev speed-up).
  turbopack: {
    root: process.cwd(),
  },
  // Tree-shake heavy barrels: only the exports actually imported ship.
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion", "three", "docx", "jspdf", "recharts", "html-to-image"],
  },

  async headers() {
    return [
      {
        // Admin and API responses must never be cached or framed.
        source: "/admin/:path*",
        headers: [
          ...securityHeaders,
          { key: "Cache-Control", value: "no-store, max-age=0" },
        ],
      },
      { source: "/api/:path*", headers: [...securityHeaders, { key: "Cache-Control", value: "no-store" }] },
      { source: "/:path*", headers: securityHeaders },
    ];
  },

  async redirects() {
    return [
      {
        source: "/programs/data-engineer",
        destination: "/programs/live/microsoft-fabric-data-engineer",
        permanent: true,
      },
    ];
  },

  async rewrites() {
    return [
      { source: "/student", destination: "/dashboard" },
      { source: "/student/dashboard", destination: "/dashboard" },
      { source: "/student/:path*", destination: "/dashboard/:path*" },
    ];
  },
};

export default nextConfig;
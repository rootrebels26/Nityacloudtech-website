import type { NextConfig } from "next";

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
  reactCompiler: true,
  poweredByHeader: false,
  compress: true,
  images: { formats: ["image/avif", "image/webp"] },
  // Tree-shake the icon barrel: only the icons actually imported ship.
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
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
};

export default nextConfig;
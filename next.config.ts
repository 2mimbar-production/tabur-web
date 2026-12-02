import type { NextConfig } from "next";

// Catatan: cacheComponents sengaja tidak diaktifkan. Hampir semua halaman Tabur
// bergantung pada sesi dan basis data, jadi model render dinamis bawaan lebih
// sederhana dan aman untuk tahap demo. Lihat docs/keputusan.md.
const khOrigin = process.env.KH_EMBED_ORIGIN ?? "";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["web-push"],
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors 'self' ${khOrigin}`.trim(),
          },
        ],
      },
      {
        source: "/((?!embed).*)",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;

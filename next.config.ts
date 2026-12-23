import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

/**
 * What a page may load and talk to. Readers keep their own TMDB key in the browser, so a page can only
 * send anything to this site and to TMDB, even if a script that does not belong here were ever to run.
 */
const policy = [
  "default-src 'self'",
  // React needs eval for its error messages in development. The picture engine is WebAssembly.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  `connect-src 'self' blob: data: https://api.themoviedb.org${dev ? " ws: wss:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "content-security-policy", value: policy },
        { key: "referrer-policy", value: "strict-origin-when-cross-origin" },
        { key: "x-content-type-options", value: "nosniff" },
        { key: "x-frame-options", value: "DENY" },
        { key: "cross-origin-opener-policy", value: "same-origin" },
        { key: "permissions-policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()" },
      ],
    },
    { source: "/owner", headers: [{ key: "x-robots-tag", value: "noindex, nofollow" }] },
  ],
  // Hides the round Next.js badge during development. Errors still appear.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

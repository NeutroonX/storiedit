import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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

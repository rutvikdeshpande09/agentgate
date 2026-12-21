import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Replay mode reads recorded runs from disk at request time.
  outputFileTracingIncludes: { "/api/replay": ["./eval/results*.json"], "/api/run": ["./eval/results*.json"], "/results": ["./eval/results*.json"] },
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

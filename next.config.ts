import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  async redirects() {
    return [
      { source: "/results", destination: "/judges#results", permanent: false },
      { source: "/how-it-works", destination: "/judges#how-it-works", permanent: false },
    ];
  },
  // Replay mode reads recorded runs from disk at request time.
  outputFileTracingIncludes: { "/": ["./eval/results*.json"], "/api/replay": ["./eval/results*.json"], "/api/run": ["./eval/results*.json"], "/judges": ["./eval/results*.json"] },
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

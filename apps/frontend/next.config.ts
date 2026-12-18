import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return ["eng", "hin", "tel"].map(lang => ({
      source: `/samples/hero-sample-call-${lang}.mp3`,
      has: [{ type: "query" as const, key: "v", value: "[a-f0-9]{16}" }],
      headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
    }));
  },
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

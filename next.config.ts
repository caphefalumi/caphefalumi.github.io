import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export", // plain files in out/, served by GitHub Pages
  images: { unoptimized: true },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;

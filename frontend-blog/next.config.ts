import type { NextConfig } from "next";

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  { protocol: "https", hostname: "images.unsplash.com" },
];

if (process.env.CF_R2_PUBLIC_URL) {
  try {
    const parsed = new URL(process.env.CF_R2_PUBLIC_URL);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.hostname
    ) {
      remotePatterns.push({
        protocol: parsed.protocol === "http:" ? "http" : "https",
        hostname: parsed.hostname,
      });
    }
  } catch {
    // Ignore invalid placeholder URL
  }
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns,
  },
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

import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
initOpenNextCloudflareForDev();

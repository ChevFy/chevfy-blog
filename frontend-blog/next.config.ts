import type { NextConfig } from "next";

const remotePatterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
  { protocol: "https", hostname: "images.unsplash.com" },
  // R2 public image host. Static entry so next/image whitelists it even when
  // CF_R2_PUBLIC_URL is unset at build time (next build reads .env, not wrangler vars).
  { protocol: "https", hostname: "cdn.chevfy.com" },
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
  // Keep postgres external so OpenNext bundles its `workerd` build (Cloudflare
  // sockets) instead of the Node one. https://opennext.js.org/cloudflare/howtos/workerd
  serverExternalPackages: ["postgres"],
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

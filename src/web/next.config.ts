import type { NextConfig } from "next";

// GitHub Pages can only serve static output, so when the deploy workflow
// sets GITHUB_PAGES=true we switch to a static export with a basePath
// matching the repo (project pages live at /<repo-name>). cacheComponents
// is incompatible with output: 'export', so it stays off in that mode.
// Local dev and Vercel leave these unset, so nothing changes there.
const githubPages = process.env.GITHUB_PAGES === "true";
const basePath = githubPages ? process.env.BASE_PATH || undefined : undefined;

const nextConfig: NextConfig = {
  // Directory-style URLs (/login/) so GitHub Pages static serving resolves
  // extensionless paths; the export otherwise writes login.html only.
  trailingSlash: true,
  ...(githubPages ? {} : { cacheComponents: true, partialPrefetching: true }),
  ...(githubPages
    ? {
        output: "export" as const,
        basePath,
        images: { unoptimized: true },
      }
    : {}),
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

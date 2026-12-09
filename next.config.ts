import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
      },
    ],
  },
  // The private PM guide is read from disk at request time; ship it with those routes.
  outputFileTracingIncludes: {
    '/pm-skills': ['./private/pm-skills/index.html'],
    '/pm-skills/download': ['./private/pm-skills/pack.zip'],
  },
  // The dashboard was built at /dashboard/preview first; keep old bookmarks working.
  async redirects() {
    return [{ source: '/dashboard/preview', destination: '/dashboard', permanent: true }];
  },
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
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

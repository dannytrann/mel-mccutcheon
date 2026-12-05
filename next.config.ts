import type { NextConfig } from "next";

// PostHog region: "us" (default) or "eu", matching the PostHog project.
const POSTHOG_REGION = process.env.POSTHOG_REGION === "eu" ? "eu" : "us";
const POSTHOG_INGEST = `https://${POSTHOG_REGION}.i.posthog.com`;
const POSTHOG_ASSETS = `https://${POSTHOG_REGION}-assets.i.posthog.com`;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/admin",
        destination: "/admin/index.html",
      },
      // PostHog reverse proxy (see instrumentation-client.ts).
      {
        source: "/ingest/static/:path*",
        destination: `${POSTHOG_ASSETS}/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${POSTHOG_INGEST}/:path*`,
      },
    ];
  },
  // Required by PostHog's API, which uses trailing slashes.
  skipTrailingSlashRedirect: true,
};

export default nextConfig;

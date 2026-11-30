import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Disable Next.js runtime sharp image optimization so @img/sharp-* (LGPL libvips) is never used at runtime.
  images: {
    unoptimized: true,
  },
  // Ensure contracts/EligibilityRegistry.sol is bundled into the Vercel serverless function for live inspection.
  outputFileTracingIncludes: {
    "/api/credentials/onchain": ["./contracts/EligibilityRegistry.sol"],
  },
};

export default nextConfig;

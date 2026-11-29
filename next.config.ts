import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Disable Next.js runtime sharp image optimization so @img/sharp-* (LGPL libvips) is never used at runtime.
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

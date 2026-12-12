import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev server is opened from a phone over the LAN, so allow that origin.
  allowedDevOrigins: ["10.32.212.71", "10.32.212.71:3000", "*.trycloudflare.com"],
};

export default nextConfig;

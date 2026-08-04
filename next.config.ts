import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev server runs on port 3001 to avoid conflicting with InfinityTrader on 3000
  devIndicators: false,
};

export default nextConfig;

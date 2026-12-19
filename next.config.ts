import type { NextConfig } from "next";
const config: NextConfig = {
  experimental: {
    turbopackFileSystemCacheForBuild: !process.env.TOPOS_NO_CACHE,
  },
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
};
export default config;

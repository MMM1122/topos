import type { NextConfig } from "next";
const config: NextConfig = {
  webpack(config) {
    if (process.env.TOPOS_NO_CACHE) config.cache = false;
    return config;
  },
  devIndicators: false,
  poweredByHeader: false,
  reactStrictMode: true,
};
export default config;

import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@docket/client"],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default config;

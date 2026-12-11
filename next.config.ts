
import type { NextConfig } from "next";

const backendURL = (
  process.env.API_URL ||
  "http://localhost:5000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async rewrites() {
    return {
      beforeFiles: [],

      afterFiles: [
        {
          source: "/api/:path*",
          destination: `${backendURL}/api/:path*`,
        },
      ],

      fallback: [],
    };
  },
};

export default nextConfig;

import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const dev = process.env.NODE_ENV !== "production";


const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    // Dev tooling needs eval for fast refresh; production never gets it.
    const headers = dev
      ? securityHeaders.map((h) =>
          h.key === "Content-Security-Policy"
            ? { ...h, value: h.value.replace("script-src 'self'", "script-src 'self' 'unsafe-eval'") }
            : h,
        )
      : securityHeaders;
    return [{ source: "/:path*", headers }];
  },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;

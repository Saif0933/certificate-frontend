export default {
  outputFileTracingRoot: process.cwd(),
  experimental: { cpus: 2 },
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ["argon2", "pdfkit", "express", "bullmq", "pino-http"],
  async rewrites() {
    if (process.env.NEXT_PUBLIC_STATIC_DEMO === "true") return [];
    if (process.env.VERCEL === "1" && !process.env.API_ORIGIN) return [];
    const origin = (process.env.API_ORIGIN || "http://127.0.0.1:4108").replace(/\/+$/, "");
    return {
      beforeFiles: [{ source: "/api/:path*", destination: origin + "/api/:path*" }],
      afterFiles: [],
      fallback: [],
    };
  },
};

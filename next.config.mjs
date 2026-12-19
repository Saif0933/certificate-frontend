export default {
  outputFileTracingRoot: process.cwd(),
  experimental: { cpus: 2 },
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination:
          (process.env.API_ORIGIN || "http://127.0.0.1:4108") + "/api/:path*",
      },
    ];
  },
};

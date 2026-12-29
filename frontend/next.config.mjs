const endpoint = new URL(
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000",
);
export default {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "no-referrer" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value:
              "base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; worker-src 'self' blob:; connect-src 'self' " +
              endpoint.origin +
              (process.env.NODE_ENV === "development" ? " ws: wss:" : ""),
          },
        ],
      },
      {
        source: "/studio-worker.js",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "connect-src 'self' https://huggingface.co https://*.hf.co; worker-src 'self' blob:",
          },
        ],
      },
    ];
  },
  env: {
    NEXT_PUBLIC_BROWSER_SEARCH:
      process.env.VERCEL === "1" && !process.env.NEXT_PUBLIC_API_URL
        ? "1"
        : "0",
  },
};

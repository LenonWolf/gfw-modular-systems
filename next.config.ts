import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentUpgrade: "security",
  },
  async headers() {
    // el flujo de recuperacion no se guarda en cache ni envia la URL como referer
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      {
        source: "/panel/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/mapa/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
      {
        source: "/recuperar-contrasena/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
      {
        source: "/activar-cuenta/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/log-in", destination: "/iniciar-sesion", permanent: true },
      { source: "/sign-up", destination: "/registro", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

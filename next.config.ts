import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Photos are shrunk in the browser first (src/components/PhotoInput.tsx); this is the safety net for when that can't run.
  // Netlify Functions accept request bodies up to 6 MB.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // On Netlify (AWS Lambda) the Prisma engine for that platform must ship inside the server function.
  outputFileTracingIncludes: {
    "/**/*": [
      "./node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node",
      "./node_modules/.prisma/client/schema.prisma",
      "./certs/supabase-root-ca.pem",
    ],
  },
  // Keep the function small: drop things the app never loads on the server.
  outputFileTracingExcludes: {
    "/**/*": [
      "./node_modules/@img/**",
      "./node_modules/sharp/**",
      "./node_modules/.prisma/client/libquery_engine-debian-*",
      "./node_modules/.prisma/client/*.wasm",
      "./node_modules/@prisma/client/runtime/*.wasm*",
      "./node_modules/@prisma/client/runtime/query_engine_bg.*",
      "./node_modules/@prisma/client/runtime/query_compiler_bg.*",
      "./node_modules/@prisma/engines/**",
      "./node_modules/prisma/**",
      "./node_modules/@playwright/**",
      "./node_modules/playwright*/**",
    ],
  },
};

export default nextConfig;

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // On serverless hosts (Netlify) the demo SQLite file is copied to /tmp at runtime,
  // so it must ship inside the function bundle, along with the Prisma engine for AWS Lambda.
  outputFileTracingIncludes: {
    "/**/*": [
      "./prisma/demo.db",
      "./node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node",
      "./node_modules/.prisma/client/schema.prisma",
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

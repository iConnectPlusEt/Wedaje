import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // On serverless hosts (Netlify) the demo SQLite file is copied to /tmp at runtime,
  // so it must be shipped inside the function bundle.
  outputFileTracingIncludes: {
    "/**/*": ["./prisma/demo.db", "./node_modules/.prisma/client/**/*", "./node_modules/@prisma/client/**/*"],
  },
};

export default nextConfig;

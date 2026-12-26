import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/dashboard/{payment-links,transactions,settlements}/export": [
      "./node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff",
      "./node_modules/@fontsource/vazirmatn/files/vazirmatn-latin-400-normal.woff",
    ],
    "/dashboard/settlements/*/receipt": [
      "./node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-400-normal.woff",
      "./node_modules/@fontsource/vazirmatn/files/vazirmatn-latin-400-normal.woff",
    ],
  },
};

export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the app is fully client-rendered and talks to the FastAPI backend at /api.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  eslint: { ignoreDuringBuilds: true },
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  env: {
    REACT_APP_BACKEND_URL: process.env.REACT_APP_BACKEND_URL || '',
  },
  allowedDevOrigins: ['*.preview.emergentagent.com', '*.emergentagent.com', '*.emergent.host'],
};

module.exports = nextConfig;

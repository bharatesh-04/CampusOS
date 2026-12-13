/** @type {import('next').NextConfig} */
const apiOrigin = process.env.CAMPUSOS_API_ORIGIN?.replace(/\/+$/, "");

const nextConfig = {
  distDir: process.env.CAMPUSOS_NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  async rewrites() {
    return apiOrigin
      ? [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }]
      : [];
  },
};

export default nextConfig;

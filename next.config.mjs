/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default nextConfig;

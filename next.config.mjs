/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  devIndicators: false,
  // stamped reports are read from disk at runtime, so ship them with the functions
  outputFileTracingIncludes: { "/*": ["./receipts/**/*"] },
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default nextConfig;

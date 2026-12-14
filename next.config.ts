import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['mammoth', 'word-extractor', 'sanitize-html'],
  images: {
    unoptimized: false,
  },
};

export default nextConfig;

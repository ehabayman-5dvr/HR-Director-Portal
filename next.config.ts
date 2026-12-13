import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['mammoth', 'word-extractor'],
  images: {
    unoptimized: false,
  },
};

export default nextConfig;

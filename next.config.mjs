import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NODE_ENV === 'production' ? '.next' : '.next-dev',
  outputFileTracingRoot: __dirname,
  serverExternalPackages: ['web-push', 'pg'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;

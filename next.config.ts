import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The end-to-end run builds into its own folder (scripts/e2e.mjs) so it never touches the dev server's `.next`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // A self-contained server in .next/standalone, which the Docker image runs.
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;

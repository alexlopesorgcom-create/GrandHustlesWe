import type { NextConfig } from 'next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

const nextConfig: NextConfig = {
  // Workspace packages ship TypeScript source.
  transpilePackages: [
    '@shinovare/core',
    '@shinovare/database',
    '@shinovare/design-system',
    '@shinovare/integrations',
    '@shinovare/motion-engine',
    '@shinovare/security',
    '@shinovare/three-engine',
  ],
  // PGlite loads its WASM + data bundle at runtime; keep it out of the server bundle.
  serverExternalPackages: ['@electric-sql/pglite'],
  outputFileTracingRoot: root,
  outputFileTracingIncludes: { '/**': ['../../node_modules/@electric-sql/pglite/dist/**/*'] },
  poweredByHeader: false,
  reactStrictMode: true,
  images: { formats: ['image/avif', 'image/webp'] },
  experimental: { globalNotFound: true },
};

export default nextConfig;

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
  // The site opens in English: the root sends visitors to /en (the query string passes through).
  // The Spanish home lives at /es; the other Spanish pages keep their paths. Temporary (307), so the
  // default language can change later without browsers having cached the redirect.
  async redirects() {
    return [{ source: '/', destination: '/en', permanent: false }];
  },
};

export default nextConfig;

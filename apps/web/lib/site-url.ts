/**
 * The site's public origin, for canonical links, language alternates and the link preview picture.
 * Preview deployments set SHINOVARE_SITE_URL. Production has no variables of its own, so on Vercel it
 * takes the production domain that Vercel itself provides (VERCEL_PROJECT_PRODUCTION_URL). Locally,
 * localhost.
 */
export const SITE_URL = new URL(
  process.env.SHINOVARE_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000'),
);

/** The link preview picture (scripts/capture-og.mjs): the hero's title and the mark under its lamps. */
export const OG_IMAGE = { url: '/og/shinovare.jpg', width: 1200, height: 630, alt: 'SHINOVARE GROUP — Beyond the ordinary' };

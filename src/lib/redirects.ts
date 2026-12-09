import type { NextConfig } from 'next';
import { MERGED_SYMPTOMS } from '../data/symptoms';

export type Redirect = Awaited<ReturnType<NonNullable<NextConfig['redirects']>>>[number];

/** rxabroad.vercel.app to rxabroad.com, path kept; the Clerk webhook is left alone on either host. */
export const CANONICAL_HOST_REDIRECT: Redirect = {
  source: '/:path((?!api/webhooks(?:/|$)).*)',
  has: [{ type: 'host', value: 'rxabroad\\.vercel\\.app' }], // Next anchors this as ^…$, so only the exact host matches
  destination: 'https://rxabroad.com/:path',
  permanent: true,
};

export function siteRedirects(): Redirect[] {
  return [
    // Merged symptom pages keep their old addresses working.
    ...Object.entries(MERGED_SYMPTOMS).map(([from, to]) => ({
      source: `/symptom/${from}`,
      destination: `/symptom/${to}`,
      permanent: true,
    })),
    CANONICAL_HOST_REDIRECT,
  ];
}

'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { isOptedOut, measuredUrl } from '@/lib/analytics';

function beforeSend(event: BeforeSendEvent): BeforeSendEvent | null {
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { globalPrivacyControl?: boolean }) : undefined;
  if (isOptedOut(nav?.doNotTrack, nav?.globalPrivacyControl)) return null;
  return { ...event, url: measuredUrl(event.url) };
}

export function SiteAnalytics() {
  return <Analytics beforeSend={beforeSend} />;
}

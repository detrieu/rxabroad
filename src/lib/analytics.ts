/** Returns the URL up to its first '?' or '#'. Works on absolute URLs and on bare paths. */
export function stripQueryAndHash(url: string): string {
  return url.split(/[?#]/, 1)[0];
}

/** True when the browser asks not to be tracked: doNotTrack === '1' or globalPrivacyControl === true. */
export function isOptedOut(
  doNotTrack: string | null | undefined,
  globalPrivacyControl: boolean | undefined,
): boolean {
  return doNotTrack === '1' || globalPrivacyControl === true;
}

/** Where "Check my trip" goes. The marker says only that a check was made, never what was in it. */
export const CHECKED_HREF = '/my-meds?check=1';

/**
 * The address a page view is counted under: the page with no query or hash. A completed check counts as its own page,
 * /my-meds/checked, so it can be told apart from a plain visit to the travel card.
 */
export function measuredUrl(url: string): string {
  const base = stripQueryAndHash(url);
  const query = new URLSearchParams(url.split('#', 1)[0].split('?')[1] ?? '');
  return /(^|\/)my-meds$/.test(base) && query.get('check') === '1' ? `${base}/checked` : base;
}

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

'use client';

import { useEffect } from 'react';
import { THEME_KEY, applyTheme, type ThemePref } from '@/lib/theme';
import { SITE_NAME } from '@/lib/site';
import './globals.css';

/**
 * Shown when the root layout itself fails, so it renders its own document without the header, footer or
 * theme script. Links are plain <a> tags: a full page load is the most reliable way back.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    let pref: ThemePref = 'system';
    try {
      pref = (localStorage.getItem(THEME_KEY) as ThemePref | null) ?? 'system';
    } catch { /* storage unavailable: follow the system theme */ }
    applyTheme(pref);
  }, []);

  return (
    <html lang="en">
      <body className="bg-background text-foreground grid min-h-dvh place-items-center p-6">
        <title>{`Something went wrong · ${SITE_NAME}`}</title>
        <main className="max-w-md text-center">
          <h1 className="text-2xl font-bold">Something went wrong</h1>
          <p className="text-muted-foreground mt-2">
            {SITE_NAME} couldn&apos;t load. Your travel card is still saved in this browser.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => retry()} className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium">
              Try again
            </button>
            <a href="/my-meds" className="rounded-md border px-4 py-2 text-sm font-medium">
              Open my travel card
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}

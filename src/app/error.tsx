'use client';

import Link from 'next/link';
import { RotateCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CONTAINER } from '@/components/Masthead';
import { PageHero } from '@/components/PageHero';

/** Replaces a page that crashed. The header and footer stay, so there is always a way back. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main>
      <PageHero eyebrow="Error" title="Something went wrong">
        This page couldn&apos;t load. Your travel card is still saved in this browser.
      </PageHero>
      <div className={`${CONTAINER} flex flex-wrap gap-3 py-8`}>
        <Button onClick={() => retry()}>
          <RotateCwIcon /> Try again
        </Button>
        <Button variant="outline" asChild>
          <Link href="/my-meds">Open my travel card</Link>
        </Button>
      </div>
    </main>
  );
}

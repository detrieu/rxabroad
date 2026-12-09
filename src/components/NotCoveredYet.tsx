'use client';

import { useEffect, useState } from 'react';
import { UpdatesSignup } from '@/components/UpdatesSignup';
import { cn } from '@/lib/utils';

/**
 * Shown under a no-results message once the person stops typing for 2 seconds: says the search isn't covered
 * and offers the updates list. The query is shown but never sent or stored.
 */
export function NotCoveredYet({ query, className }: { query: string; className?: string }) {
  const q = query.trim();
  const [settled, setSettled] = useState<string | null>(null);

  useEffect(() => {
    if (q.length < 3) return;
    const t = setTimeout(() => setSettled(q), 2000);
    return () => clearTimeout(t);
  }, [q]);

  if (q.length < 3 || settled !== q) return null;

  return (
    <div className={cn('text-sm', className)}>
      <p>Rx Abroad doesn&apos;t cover “{q}” yet.</p>
      <UpdatesSignup />
    </div>
  );
}

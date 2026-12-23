'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

/**
 * A <details> that renders its body the first time it opens, so a long list doesn't put every closed table in the page.
 * Printing opens every entry (see PrintButton), so all bodies are rendered before the browser lays the page out.
 */
export function LazyDetails({ open = false, summary, className, children }: {
  open?: boolean;
  summary: ReactNode;
  className?: string;
  children: () => ReactNode;
}) {
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (opened) return;
    const render = () => flushSync(() => setOpened(true));
    window.addEventListener('beforeprint', render);
    return () => window.removeEventListener('beforeprint', render);
  }, [opened]);

  return (
    <details className={className} open={open} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      {summary}
      {(open || opened) && children()}
    </details>
  );
}

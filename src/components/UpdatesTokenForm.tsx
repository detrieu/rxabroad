'use client';

import { useActionState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { TokenFormState } from '@/lib/updates';

/** One-button form that posts a signed token to a server action. */
export function UpdatesTokenForm({
  action,
  token,
  label,
  done,
  bad,
}: {
  action: (prev: TokenFormState, formData: FormData) => Promise<TokenFormState>;
  token: string;
  label: string;
  done: ReactNode;
  bad: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, 'idle');
  if (state === 'done') return <p aria-live="polite">{done}</p>;
  if (state === 'bad') return <>{bad}</>;
  return (
    <form action={formAction}>
      <input type="hidden" name="t" value={token} />
      <Button type="submit" disabled={pending}>
        {label}
      </Button>
    </form>
  );
}

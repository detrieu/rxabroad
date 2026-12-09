'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EMAIL_MAX_LENGTH } from '@/lib/updates';

type State = 'idle' | 'sending' | 'sent' | 'invalid' | 'error';

/** Optional email signup for news of new medicines and countries. Sends only the address, never a search. */
export function UpdatesSignup() {
  const id = useId();
  const [email, setEmail] = useState('');
  const [state, setState] = useState<State>('idle');

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState('sending');
    const website = new FormData(e.currentTarget).get('website');
    try {
      const res = await fetch('/api/updates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, website }),
      });
      if (res.ok) setState('sent');
      else if (res.status === 400) setState('invalid');
      else setState('error');
    } catch {
      setState('error');
    }
  }

  if (state === 'sent') {
    return (
      <div aria-live="polite" className="mt-3">
        <p>Thanks. Check your email to confirm.</p>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="mt-3 grid gap-2 text-left" aria-live="polite">
      <label htmlFor={id} className="font-medium">
        Get an email when we add medicines or countries.
      </label>
      <Input
        id={id}
        name="email"
        type="email"
        required
        autoComplete="email"
        maxLength={EMAIL_MAX_LENGTH}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      {/* Hidden from people; a bot that fills it in is ignored. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <p className="text-muted-foreground text-xs">Your email address only, kept apart from anything you search for.</p>
      {state === 'invalid' && <p className="text-destructive text-xs">Check the email address.</p>}
      {state === 'error' && <p className="text-destructive text-xs">That didn&apos;t work. Try again later.</p>}
      <Button type="submit" size="sm" disabled={state === 'sending'} className="justify-self-start">
        Email me
      </Button>
    </form>
  );
}

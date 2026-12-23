import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { state } = vi.hoisted(() => ({ state: { value: {} as Record<string, unknown> } }));
vi.mock('@clerk/nextjs', () => ({ SignInButton: ({ children }: { children: unknown }) => children }));
vi.mock('@/lib/use-trips', () => ({ useTrips: () => state.value }));

import { TripsPanel } from './TripsPanel';

const noop = () => {};
const render = () => renderToStaticMarkup(createElement(TripsPanel, { meds: ['ibuprofen'], dests: ['JP'], setMeds: noop, setDests: noop }));

beforeEach(() => {
  state.value = { isPending: false, userId: 'u', trips: [], loadFailed: false, consented: true, active: null, activeId: null, name: '', saveState: 'idle' };
});

describe('TripsPanel', () => {
  it('says when trips did not load, offers a retry, and hides the save form', () => {
    state.value = { ...state.value, trips: null, loadFailed: true, consented: false };
    const html = render();
    expect(html).toContain('We couldn’t load your trips.');
    expect(html).toContain('Try again</button>');
    expect(html).not.toContain('Save as trip');
  });

  it('shows the save form, and no error, for an account with no trips', () => {
    const html = render();
    expect(html).toContain('Save as trip');
    expect(html).not.toContain('We couldn’t load your trips.');
  });
});

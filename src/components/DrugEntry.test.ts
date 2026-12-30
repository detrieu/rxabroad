import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }) }));

import { COUNTRIES, DRUGS, getDrug } from '@/data';
import { DrugEntry } from './DrugEntry';

const render = (open?: boolean) => renderToStaticMarkup(createElement(DrugEntry, { drug: getDrug('ibuprofen')!, countries: COUNTRIES, open }));

describe('DrugEntry', () => {
  it('leaves the table out of a closed entry and keeps the link to the medicine page', () => {
    const html = render();
    expect(html).not.toContain('role="table"');
    expect(html).toContain('href="/drug/ibuprofen"');
  });

  it('has every destination when it is open', () => {
    const html = render(true);
    expect(html.match(/role="row"/g)).toHaveLength(COUNTRIES.length + 1);
    for (const c of COUNTRIES) expect(html).toContain(`/drug/ibuprofen/${c.slug}`);
  });

  it('keeps a closed entry small, since the home page lists dozens', () => {
    for (const drug of DRUGS) {
      expect(renderToStaticMarkup(createElement(DrugEntry, { drug, countries: COUNTRIES })).length).toBeLessThan(40_000);
    }
  });
});

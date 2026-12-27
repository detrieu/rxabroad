import { describe, expect, it } from 'vitest';
import { draftProducts, draftSuggestion, hasEveryIngredient, listedIngredients, productStatus } from './lib.mjs';

const hydro = { id: 'hydrocodone', generic: 'Hydrocodone / Paracetamol combination' };
const pill = { id: 'birth-control-pill', generic: 'Ethinylestradiol / Levonorgestrel (birth control pill)' };

describe('listedIngredients', () => {
  it('cleans every ingredient', () => {
    expect(listedIngredients(hydro)).toEqual(['Hydrocodone', 'Paracetamol']);
    expect(listedIngredients(pill)).toEqual(['Ethinylestradiol', 'Levonorgestrel']);
  });
});

describe('hasEveryIngredient', () => {
  it('knows aliases and split spellings', () => {
    expect(hasEveryIngredient(hydro, ['HYDROCODONE BITARTRATE', 'ACETAMINOPHEN'])).toBe(true);
    expect(hasEveryIngredient(pill, ['ETHINYL ESTRADIOL', 'LEVONORGESTREL'])).toBe(true);
  });

  it('is false with an ingredient missing or only one name', () => {
    expect(hasEveryIngredient(hydro, ['HYDROCODONE', 'HOMATROPINE'])).toBe(false);
    expect(hasEveryIngredient(hydro, ['HYDROCODONE AND ACETAMINOPHEN'])).toBe(false);
  });
});

describe('draftProducts', () => {
  const products = [{ names: ['Hydrocodone'] }, { names: ['Hydrocodone', 'Paracetamol'] }];
  const opts = { isSingle: (p) => p.names.length === 1, namesOf: (p) => p.names };

  it('keeps full combinations for a combination drug', () => {
    expect(draftProducts(hydro, products, opts)).toEqual({ products: [products[1]], pool: [products[1]] });
  });

  it('lists everything but pools single products for a single drug', () => {
    expect(draftProducts({ generic: 'Hydrocodone' }, products, opts)).toEqual({ products, pool: [products[0]] });
  });
});

describe('productStatus', () => {
  it('asserts nothing for null or NO_RX', () => {
    expect([null, 'NO_RX', 'RX'].map(productStatus)).toEqual(['UNCONFIRMED', 'UNCONFIRMED', 'RX']);
  });
});

describe('draftSuggestion', () => {
  it('adds nothing without reasons', () => {
    expect(draftSuggestion({ registryStatus: 'RX', classes: ['RX'], blank: [false, null], info: [] })).toEqual({});
  });

  it('keeps the suggestion with info only', () => {
    expect(draftSuggestion({ registryStatus: 'RX', classes: ['RX'], blank: [], info: ['A sample'] })).toEqual({ note: 'A sample' });
  });

  it('blanks the suggestion and joins the reasons', () => {
    expect(draftSuggestion({ registryStatus: null, classes: [], blank: ['One'], info: ['Two'] })).toEqual({ suggestedStatus: null, note: 'One. Two' });
  });

  it('blanks the suggestion when the 10% rule hid a controlled class', () => {
    expect(draftSuggestion({ registryStatus: 'RX', classes: ['CONTROLLED', 'RX'], blank: [], info: [] }))
      .toEqual({ suggestedStatus: null, note: 'Some products are controlled: no status suggested' });
  });
});

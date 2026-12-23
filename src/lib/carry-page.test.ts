import { describe, expect, it } from 'vitest';
import { COUNTRIES, DRUGS, entryFor, entryForCountry, getCountryBySlug, getDrug, statusMeta, type Country, type Drug } from '@/data';
import { carryRuleFor } from '@/data/carry-rules';
import { askName, carryDescription, carryLead, drugInCountryMeta, firstSentence, NO_RULE_TEXT, noRuleText, ruleCheckedLine, truncateAtWord } from './carry-page';
import { formatDate } from './dates';

describe('firstSentence', () => {
  it('returns only the first sentence', () => {
    expect(firstSentence('Controlled here. More text.')).toBe('Controlled here.');
  });
  it('does not split on 2.16 g', () => {
    expect(firstSentence('Up to 2.16 g in total. Then more.')).toBe('Up to 2.16 g in total.');
  });
  it('returns the whole text with no terminator', () => {
    expect(firstSentence('No terminator here ')).toBe('No terminator here');
  });
});

describe('truncateAtWord', () => {
  it('keeps all 160 characters when the next char is a space', () => {
    const text = `${'a'.repeat(159)}b c`;
    expect(text[160]).toBe(' ');
    expect(truncateAtWord(text)).toBe(text.slice(0, 160));
  });
});

describe('carryDescription', () => {
  it('joins the first sentence and the ask-for name', () => {
    expect(carryDescription('Controlled here. More text.', 'Ritalin')).toBe('Controlled here. Ask for Ritalin.');
  });
  it('leaves out Ask for when there is no name', () => {
    expect(carryDescription('Controlled here. More text.', null)).toBe('Controlled here.');
  });
  it('cuts a long first sentence on a whole word', () => {
    const text = `${'word '.repeat(60).trim()}.`;
    const out = carryDescription(text, 'Ritalin');
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith(' ')).toBe(false);
    expect(text.startsWith(out)).toBe(true);
    expect(text[out.length]).toBe(' ');
  });
});

describe('ruleCheckedLine', () => {
  it('formats the date, or gives null', () => {
    expect(ruleCheckedLine({ checkedAt: '2026-11-20' })).toBe('Checked Nov 20, 2026');
    expect(ruleCheckedLine(undefined)).toBeNull();
    expect(ruleCheckedLine({})).toBeNull();
  });
});

describe('carryLead', () => {
  it('gives France’s amoxicillin verdict and day limit', () => {
    const drug = getDrug('amoxicillin')!;
    const entry = entryFor(drug, 'FR');
    expect(entry.status).toBe('RX');
    const lead = carryLead(carryRuleFor(drug, 'FR', entry));
    expect(lead.verdict).toMatchObject({ verdict: 'limit', tone: 'DEFAULT' });
    expect(lead.dayLimit).toBe('Limit: 90 days.');
  });
  it('is empty where there is no carry answer', () => {
    expect(carryLead({ kind: 'none' })).toEqual({ verdict: null, dayLimit: null });
  });
});

describe('noRuleText', () => {
  it('speaks up only where there is no carry answer', () => {
    expect(noRuleText({ kind: 'none' })).toBe(NO_RULE_TEXT);
    expect(noRuleText({ kind: 'controlled', caution: 'CONTROLLED' })).toBeNull();
    expect(noRuleText({ kind: 'controlled', caution: 'BANNED' })).toBeNull();
  });
  it('leaves no shown medicine and country without an answer or the line', () => {
    let lines = 0;
    for (const drug of DRUGS) {
      for (const c of COUNTRIES) {
        const carry = carryRuleFor(drug, c.code, entryFor(drug, c.code));
        const answered = carry.rule !== undefined || carry.caution !== undefined;
        expect(noRuleText(carry) === null).toBe(answered);
        if (!answered) lines++;
      }
    }
    expect(lines).toBeGreaterThan(0);
  });
});

describe('drugInCountryMeta', () => {
  it('keeps today’s title and description where there is no carry answer', () => {
    const drug = getDrug('amoxicillin')!;
    const country = getCountryBySlug('france')!;
    const entry = entryFor(drug, country.code);
    const name = askName(entry);
    const ask = !name ? entry.brand.toLowerCase()
      : entry.brand.startsWith('Sold generic as') ? `ask for "${name}", sold as a generic`
      : `ask for ${entry.brand}`;
    const legacy = {
      title: `${drug.generic} in ${country.name}${name ? `: ${name}` : ''}`,
      description:
        `${drug.generic}${drug.usAlt ? ` (${drug.usAlt})` : ''} in ${country.name}: ` +
        `${ask}. Status: ${statusMeta(entry.status).label}.` +
        (entry.verified ? ` Checked against ${entry.verified.registry} on ${formatDate(entry.verified.checked)}.` : ''),
    };
    const meta = drugInCountryMeta(drug, country, entry, carryRuleFor(drug, country.code, entry, {}));
    expect(meta).toEqual(legacy);
    expect(meta.title).toBe('Amoxicillin in France: Clamoxyl');
  });

  it('asks the question where there is a carry answer', () => {
    const drug = getDrug('methylphenidate')!;
    const country = getCountryBySlug('japan')!;
    const entry = entryFor(drug, country.code);
    const meta = drugInCountryMeta(drug, country, entry, carryRuleFor(drug, country.code, entry));
    expect(meta.title).toBe('Can you bring Methylphenidate into Japan?');
    expect(meta.description.startsWith('Controlled here as a psychotropic under Japanese law.')).toBe(true);
    expect(meta.description.length).toBeLessThanOrEqual(160);
  });
});

describe('entry-rules entries', () => {
  const country = { code: 'XX', slug: 'xx', name: 'Testland', kind: 'entry-rules' } as unknown as Country;
  const drugFor = (status: string) =>
    ({
      id: 'd', generic: 'Foo', cls: 'c',
      countries: { XX: { brand: 'Not known', status, confidence: 'low', note: null, source: null } },
    }) as unknown as Drug;

  it('has no ask-for name', () => {
    expect(askName(entryForCountry(drugFor('RX'), country))).toBeNull();
  });
  it('has no Ask for in the no-carry meta and no title suffix', () => {
    const d = drugFor('RX');
    const e = entryForCountry(d, country);
    const meta = drugInCountryMeta(d, country, e, carryRuleFor(d, country.code, e));
    expect(meta.description).not.toContain('Ask for');
    expect(meta.title).toBe('Foo in Testland');
  });
  it('has no Ask for in the carry description', () => {
    const d = drugFor('CONTROLLED');
    const e = entryForCountry(d, country);
    const meta = drugInCountryMeta(d, country, e, carryRuleFor(d, country.code, e));
    expect(meta.description).not.toContain(' Ask for ');
  });
});

import { describe, expect, it } from 'vitest';
import { stripQueryAndHash } from './analytics';
import { parseTripHash, tripHash, type SharedTrip } from './trip-link';

const trip: SharedTrip = {
  meds: ['oxycodone', 'ibuprofen'], dests: ['JP', 'FR'], layovers: ['FR'], dates: { depart: '2027-03-15', days: 10 },
};

describe('trip links', () => {
  it('round-trips a whole trip and one with only medicines', () => {
    expect(parseTripHash(tripHash(trip))).toEqual(trip);
    const small: SharedTrip = { meds: ['ibuprofen'], dests: [], layovers: [], dates: { depart: null, days: null } };
    expect(parseTripHash(tripHash(small))).toEqual(small);
  });

  it('keeps everything after the #, so no server or page count sees it', () => {
    const url = new URL(`https://rxabroad.com/my-meds${tripHash(trip)}`);
    expect(url.pathname + url.search).toBe('/my-meds');
    expect(stripQueryAndHash(url.href)).toBe('https://rxabroad.com/my-meds');
  });

  it('drops unknown and hidden medicines and countries, repeats, and bad dates', () => {
    expect(parseTripHash('#trip=1&m=ibuprofen,nope,zolpidem,ibuprofen&c=JP,XX,IN,JP&l=FR,JP&d=2027-02-31&n=9999')).toEqual({
      meds: ['ibuprofen'], dests: ['JP'], layovers: ['JP'], dates: { depart: null, days: null },
    });
  });

  it.each(['', '#', '#bringing', '#trip=2&m=ibuprofen', '#trip=1', '#trip=1&m=nope&c=XX', '#trip=1&m=%E0%A4%A', `#trip=1&m=${'ibuprofen,'.repeat(900)}`])(
    'ignores %.40s',
    (hash) => expect(parseTripHash(hash)).toBeNull(),
  );
});

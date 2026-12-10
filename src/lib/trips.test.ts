import { describe, expect, it } from 'vitest';
import { cleanTripInput, type TripInput } from './trips';

const base = { name: 'Trip', destinations: ['JP'], meds: [] as string[] };
const clean = (extra: Record<string, unknown>) => cleanTripInput({ ...base, ...extra } as unknown as TripInput);

describe('cleanTripInput dates', () => {
  it('keeps valid dates', () => {
    expect(clean({ depart: '2027-03-15', days: 14 })).toMatchObject({ depart: '2027-03-15', days: 14 });
  });

  it('reads missing dates as null', () => {
    expect(clean({})).toMatchObject({ depart: null, days: null });
    expect(clean({ depart: undefined, days: undefined })).toMatchObject({ depart: null, days: null });
  });

  it('drops a non-string depart and a non-number days', () => {
    expect(clean({ depart: 20270315, days: '14' })).toMatchObject({ depart: null, days: null });
  });

  it('drops a depart with a pipe, keeping days', () => {
    expect(clean({ depart: '2027-03-15|9', days: 7 })).toMatchObject({ depart: null, days: 7 });
  });

  it('drops an impossible date, keeping days', () => {
    expect(clean({ depart: '2027-02-30', days: 7 })).toMatchObject({ depart: null, days: 7 });
  });

  it('drops days of 0, 366 and 14.5, keeping depart', () => {
    for (const days of [0, 366, 14.5]) {
      expect(clean({ depart: '2027-03-15', days })).toMatchObject({ depart: '2027-03-15', days: null });
    }
  });
});

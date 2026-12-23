import { describe, expect, it } from 'vitest';
import type { Rule } from '@/data/carry-rules';
import {
  countryDeadlines,
  reminderKind,
  selectReminders,
  sentKey,
  tripIsOver,
  type ReminderTrip,
  type RuleFor,
} from './trip-reminders';

// Departure 2027-03-15, rule applies 20 days before: deadline 2027-02-23.
const rule = (applyDaysBefore?: number): Rule => ({ text: 'x', applyDaysBefore });
const ruleFor: RuleFor = () => rule(20);
const trip = (over: Partial<ReminderTrip> = {}): ReminderTrip => ({
  id: 't1', userId: 'user_a', depart: '2027-03-15', days: 10, destinations: ['JP'], meds: ['m1'], ...over,
});
const select = (today: string, over: Partial<Parameters<typeof selectReminders>[0]> = {}, rf: RuleFor = ruleFor) =>
  selectReminders({ trips: [trip()], today, consented: new Set(['user_a']), sent: new Set(), ...over }, rf);

describe('selectReminders', () => {
  it('is due 30 and 14 days before the deadline', () => {
    expect(select('2027-01-24')[0].countries).toEqual([{ code: 'JP', applyBy: '2027-02-23', kind: 'apply-30:JP:2027-02-23' }]);
    expect(select('2027-02-09')[0].countries).toEqual([{ code: 'JP', applyBy: '2027-02-23', kind: 'apply-14:JP:2027-02-23' }]);
  });

  it('is not due before the first mark or after the deadline', () => {
    expect(select('2027-01-14')).toEqual([]); // 40 days before
    expect(select('2027-01-23')).toEqual([]); // 31 days before
    expect(select('2027-02-24')).toEqual([]); // the day after
  });

  it('sends a trip saved late one reminder, for the nearest mark', () => {
    expect(select('2027-02-03')[0].countries.map((c) => c.kind)).toEqual(['apply-30:JP:2027-02-23']); // 20 days before
    expect(select('2027-02-18')[0].countries.map((c) => c.kind)).toEqual(['apply-14:JP:2027-02-23']); // 5 days before
    expect(select('2027-02-23')[0].countries.map((c) => c.kind)).toEqual(['apply-14:JP:2027-02-23']); // the last day
  });

  it('catches up the day after a missed run', () => {
    expect(select('2027-01-25')[0].countries.map((c) => c.kind)).toEqual(['apply-30:JP:2027-02-23']);
  });

  it('sends each mark once over the whole countdown', () => {
    const sent = new Set<string>();
    const kinds: string[] = [];
    for (let day = 0; day < 60; day++) {
      const today = new Date(Date.UTC(2027, 0, 1 + day)).toISOString().slice(0, 10);
      for (const c of select(today, { sent })[0]?.countries ?? []) {
        kinds.push(c.kind);
        sent.add(sentKey('t1', c.kind));
      }
    }
    expect(kinds).toEqual(['apply-30:JP:2027-02-23', 'apply-14:JP:2027-02-23']);
  });

  it('skips a reminder already sent', () => {
    const sent = new Set([sentKey('t1', 'apply-30:JP:2027-02-23')]);
    expect(select('2027-01-24', { sent })).toEqual([]);
  });

  it('sends again for a new deadline after the trip dates move', () => {
    // A 30-day reminder went out for the old 2027-02-23 deadline; the trip now departs 2027-03-22 (deadline 2027-03-02).
    const sent = new Set([sentKey('t1', 'apply-30:JP:2027-02-23')]);
    const moved = [trip({ depart: '2027-03-22' })];
    expect(select('2027-01-31', { sent, trips: moved })[0].countries).toEqual([
      { code: 'JP', applyBy: '2027-03-02', kind: 'apply-30:JP:2027-03-02' },
    ]);
  });

  it('skips a trip that is over', () => {
    expect(select('2027-01-24', { trips: [trip({ depart: '2027-01-20', days: 3 })] })).toEqual([]);
    expect(select('2027-01-24', { trips: [trip({ depart: '2027-01-24', days: null })] })).toEqual([]);
  });

  it('skips a rule with no applyDaysBefore', () => {
    expect(select('2027-01-24', {}, () => rule())).toEqual([]);
  });

  it('skips a trip with no departure date', () => {
    expect(select('2027-01-24', { trips: [trip({ depart: null })] })).toEqual([]);
  });

  it('groups two countries due the same day into one email', () => {
    const out = select('2027-01-24', { trips: [trip({ destinations: ['JP', 'FR'] })] });
    expect(out).toHaveLength(1);
    expect(out[0].countries.map((c) => c.code)).toEqual(['JP', 'FR']);
  });

  it('keeps the earliest deadline per country', () => {
    const rf: RuleFor = (id) => rule(id === 'm1' ? 20 : 30);
    expect(countryDeadlines(trip({ meds: ['m1', 'm2'] }), rf)).toEqual([{ code: 'JP', applyBy: '2027-02-13' }]);
  });

  it('skips an owner who has not consented', () => {
    expect(select('2027-01-24', { consented: new Set() })).toEqual([]);
  });

  it('gives each trip its own email', () => {
    const out = select('2027-01-24', { trips: [trip(), trip({ id: 't2' })] });
    expect(out.map((e) => e.tripId)).toEqual(['t1', 't2']);
  });

  it('allows a deadline on the departure date itself', () => {
    expect(countryDeadlines(trip(), () => rule(0))).toEqual([{ code: 'JP', applyBy: '2027-03-15' }]);
  });

  it('formats the kind', () => {
    expect(reminderKind(30, 'JP', '2027-02-23')).toBe('apply-30:JP:2027-02-23');
  });
});

describe('tripIsOver', () => {
  it('is over on depart + days', () => {
    expect(tripIsOver('2027-03-15', 10, '2027-03-24')).toBe(false);
    expect(tripIsOver('2027-03-15', 10, '2027-03-25')).toBe(true);
  });
  it('is over on the departure date when days is null', () => {
    expect(tripIsOver('2027-03-15', null, '2027-03-14')).toBe(false);
    expect(tripIsOver('2027-03-15', null, '2027-03-15')).toBe(true);
  });
});


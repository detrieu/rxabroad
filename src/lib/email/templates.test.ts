import { describe, expect, it } from 'vitest';
import type { CountryCode } from '@/data';
import { selectReminders, type RuleFor } from '@/lib/trip-reminders';
import { confirmEmail, ruleChangeEmail, tripReminderEmail } from './templates';

const links = {
  confirmUrl: 'https://example.com/updates/confirm?t=AAA.BBB',
  leaveUrl: 'https://example.com/updates/leave?t=CCC.DDD',
};

describe('confirmEmail', () => {
  const mail = confirmEmail(links);
  it('matches the snapshot', () => expect(mail).toMatchSnapshot());
  it('has the subject', () => expect(mail.subject).toBe('Confirm your Rx Abroad updates'));
  it('has no images', () => expect(mail.html).not.toContain('<img'));
  it('has both URLs in the text', () => {
    expect(mail.text).toContain(links.confirmUrl);
    expect(mail.text).toContain(links.leaveUrl);
  });
});

describe('tripReminderEmail', () => {
  const ruleFor: RuleFor = () => ({ text: 'x', applyDaysBefore: 20 });
  const due = (destinations: string[]) =>
    selectReminders(
      {
        trips: [{ id: 't1', userId: 'user_a', depart: '2027-03-15', days: 10, destinations, meds: ['oxycodone'] }],
        today: '2027-01-24',
        consented: new Set(['user_a']),
        sent: new Set(),
      },
      ruleFor,
    )[0];
  const tripLinks = { myMedsUrl: 'https://example.com/my-meds', stopUrl: 'https://example.com/trip-emails/off?t=AAA.BBB' };
  const mail = tripReminderEmail(due(['JP']), tripLinks);

  it('matches the snapshot', () => expect(mail).toMatchSnapshot());
  it('names one country in the subject', () => expect(mail.subject).toBe('Permit deadline for your trip to Japan'));
  it('counts the other countries in the subject', () => {
    const three = tripReminderEmail(due(['JP', 'FR', 'DE'] as CountryCode[]), tripLinks);
    expect(three.subject).toBe('Permit deadline for your trip to Japan and 2 more');
  });
  it('names no medicine and not the trip', () => {
    for (const body of [mail.text, mail.html]) {
      expect(body).not.toContain('oxycodone');
      expect(body).not.toContain('Oxycodone');
      expect(body).not.toContain('Oxy run');
    }
  });
  it('has no images', () => expect(mail.html).not.toContain('<img'));
});

describe('ruleChangeEmail', () => {
  const tripLinks = { myMedsUrl: 'https://example.com/my-meds', stopUrl: 'https://example.com/trip-emails/off?t=AAA.BBB' };
  const alert = (codes: string[]) => ({ countries: codes.map((code) => ({ code, changedOn: '2027-01-10' })) });
  const mail = ruleChangeEmail(alert(['JP']), tripLinks);

  it('matches the snapshot', () => expect(mail).toMatchSnapshot());
  it('names one country in the subject', () => expect(mail.subject).toBe('A rule changed for your trip to Japan'));
  it('counts the other countries in the subject', () => {
    expect(ruleChangeEmail(alert(['JP', 'FR', 'DE']), tripLinks).subject).toBe('A rule changed for your trip to Japan and 2 more');
  });
  it('has the body line with the date', () => {
    expect(mail.text).toContain('Japan: a rule for a medicine on your trip changed on Jan 10, 2027.');
  });
  it('names no medicine and not the trip', () => {
    for (const body of [mail.text, mail.html]) {
      expect(body).not.toContain('oxycodone');
      expect(body).not.toContain('Oxycodone');
      expect(body).not.toContain('Oxy run');
    }
  });
  it('has no images', () => expect(mail.html).not.toContain('<img'));
});

import { getCountry } from '@/data';
import { formatDate } from '@/lib/dates';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const link = (url: string) => `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`;

export function confirmEmail(links: { confirmUrl: string; leaveUrl: string }): { subject: string; text: string; html: string } {
  const subject = 'Confirm your Rx Abroad updates';
  const text = `Confirm that you want an email when Rx Abroad adds medicines or countries:
${links.confirmUrl}

If you didn't ask for this, ignore this email. We'll delete your address in 30 days.

Leave the list: ${links.leaveUrl}`;
  const html = [
    `<p>Confirm that you want an email when Rx Abroad adds medicines or countries:</p>`,
    `<p>${link(links.confirmUrl)}</p>`,
    `<p>${escapeHtml("If you didn't ask for this, ignore this email. We'll delete your address in 30 days.")}</p>`,
    `<p>Leave the list: ${link(links.leaveUrl)}</p>`,
  ].join('\n');
  return { subject, text, html };
}

/** The permit-deadline reminder. Names countries and dates only: never a medicine, a status or the trip's name. */
export function tripReminderEmail(
  due: { depart: string; countries: { code: string; applyBy: string }[] },
  links: { myMedsUrl: string; stopUrl: string },
): { subject: string; text: string; html: string } {
  const name = (code: string) => getCountry(code)?.name ?? code;
  const first = name(due.countries[0].code);
  const n = due.countries.length;
  const subject = `Permit deadline for your trip to ${first}${n > 1 ? ` and ${n - 1} more` : ''}`;
  const departLine = `Your trip departs on ${formatDate(due.depart)}.`;
  const lines = due.countries.map((c) => `${name(c.code)}: apply by ${formatDate(c.applyBy)}.`);
  const text = `${departLine}

${lines.join('\n')}

Open your trip to see what to apply for:
${links.myMedsUrl}

To stop these emails:
${links.stopUrl}`;
  const html = [
    `<p>${escapeHtml(departLine)}</p>`,
    ...lines.map((l) => `<p>${escapeHtml(l)}</p>`),
    `<p>Open your trip to see what to apply for:</p>`,
    `<p>${link(links.myMedsUrl)}</p>`,
    `<p>To stop these emails:</p>`,
    `<p>${link(links.stopUrl)}</p>`,
  ].join('\n');
  return { subject, text, html };
}

/** The rule-change alert. Names countries and dates only: never a medicine, a status, the rule or the trip's name. */
export function ruleChangeEmail(
  alert: { countries: { code: string; changedOn: string }[] },
  links: { myMedsUrl: string; stopUrl: string },
): { subject: string; text: string; html: string } {
  const name = (code: string) => getCountry(code)?.name ?? code;
  const first = name(alert.countries[0].code);
  const n = alert.countries.length;
  const subject = `A rule changed for your trip to ${first}${n > 1 ? ` and ${n - 1} more` : ''}`;
  const lines = alert.countries.map((c) => `${name(c.code)}: a rule for a medicine on your trip changed on ${formatDate(c.changedOn)}.`);
  const text = `${lines.join('\n')}

Open your trip to see the current answer:
${links.myMedsUrl}

To stop these emails:
${links.stopUrl}`;
  const html = [
    ...lines.map((l) => `<p>${escapeHtml(l)}</p>`),
    `<p>Open your trip to see the current answer:</p>`,
    `<p>${link(links.myMedsUrl)}</p>`,
    `<p>To stop these emails:</p>`,
    `<p>${link(links.stopUrl)}</p>`,
  ].join('\n');
  return { subject, text, html };
}

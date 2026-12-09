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

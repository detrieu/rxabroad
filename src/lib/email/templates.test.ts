import { describe, expect, it } from 'vitest';
import { confirmEmail } from './templates';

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

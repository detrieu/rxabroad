import { beforeEach, describe, expect, it } from 'vitest';
import { CONFIRM_TOKEN_TTL_MS, signToken, verifyToken } from './tokens';

const ID = '123e4567-e89b-42d3-a456-426614174000';
const OTHER = '123e4567-e89b-42d3-a456-426614174999';

beforeEach(() => {
  process.env.UPDATES_TOKEN_SECRET = 'test-secret';
});

describe('tokens', () => {
  it('round-trips both purposes', () => {
    expect(verifyToken(signToken(ID, 'confirm'), 'confirm')).toBe(ID);
    expect(verifyToken(signToken(ID, 'leave'), 'leave')).toBe(ID);
  });

  it('rejects a tampered payload', () => {
    const [, sig] = signToken(ID, 'leave')!.split('.');
    const body = Buffer.from(JSON.stringify({ id: OTHER, p: 'leave' })).toString('base64url');
    expect(verifyToken(`${body}.${sig}`, 'leave')).toBeNull();
  });

  it('rejects a tampered signature', () => {
    const token = signToken(ID, 'leave')!;
    const last = token.slice(-1);
    expect(verifyToken(token.slice(0, -1) + (last === 'A' ? 'B' : 'A'), 'leave')).toBeNull();
  });

  it('rejects the wrong purpose both ways', () => {
    expect(verifyToken(signToken(ID, 'confirm'), 'leave')).toBeNull();
    expect(verifyToken(signToken(ID, 'leave'), 'confirm')).toBeNull();
  });

  it('expires confirm tokens', () => {
    const now = 1_000_000;
    const token = signToken(ID, 'confirm', now);
    expect(verifyToken(token, 'confirm', now + CONFIRM_TOKEN_TTL_MS - 1)).toBe(ID);
    expect(verifyToken(token, 'confirm', now + CONFIRM_TOKEN_TTL_MS + 1)).toBeNull();
  });

  it('needs the secret', () => {
    const token = signToken(ID, 'leave');
    delete process.env.UPDATES_TOKEN_SECRET;
    expect(signToken(ID, 'leave')).toBeNull();
    expect(verifyToken(token, 'leave')).toBeNull();
  });

  it.each(['', 'a.b', 'x', null, 'a'.repeat(600)])('rejects junk %j', (junk) => {
    expect(verifyToken(junk, 'leave')).toBeNull();
  });

  it('rejects a non-UUID id', () => {
    expect(verifyToken(signToken('not-a-uuid', 'leave'), 'leave')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { endpointOf, pendingMigrations } from './lib.mjs';

describe('pendingMigrations', () => {
  it('lists what has not been applied, in order, and ignores other files', () => {
    expect(pendingMigrations(['003.sql', '001.sql', 'notes.md', '002.sql'], ['001.sql'])).toEqual(['002.sql', '003.sql']);
  });
  it('is empty when all are applied, and everything on a new database', () => {
    expect(pendingMigrations(['001.sql'], ['001.sql'])).toEqual([]);
    expect(pendingMigrations(['001.sql'], [])).toEqual(['001.sql']);
  });
});

describe('endpointOf', () => {
  it('names the endpoint without credentials or the pooler suffix', () => {
    expect(endpointOf('postgresql://user:secret@ep-cool-name-123-pooler.us-east-2.aws.neon.tech/db')).toBe('ep-cool-name-123');
  });
});

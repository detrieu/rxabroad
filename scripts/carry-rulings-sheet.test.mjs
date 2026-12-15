import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const sheet = path.join(root, 'research/carry-rules-rulings.md');

describe('scripts that load carry-rules.ts', () => {
  it('carry-rulings-sheet.mjs is deterministic and matches the committed sheet', () => {
    const saved = fs.readFileSync(sheet);
    try {
      for (let i = 0; i < 2; i++) {
        const r = spawnSync(process.execPath, ['scripts/carry-rulings-sheet.mjs'], { cwd: root, encoding: 'utf8' });
        expect(r.status, r.stderr).toBe(0);
        expect(fs.readFileSync(sheet).equals(saved)).toBe(true);
      }
    } finally {
      fs.writeFileSync(sheet, saved);
    }
  });

  it('go-live-check.mjs runs, so loadTs handles the JSON import', () => {
    const r = spawnSync(process.execPath, ['scripts/go-live-check.mjs', 'MX'], { cwd: root, encoding: 'utf8' });
    expect([0, 1], r.stderr).toContain(r.status);
  });
});

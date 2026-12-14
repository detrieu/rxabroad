import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';

const entry = { brand: 'B', status: 'RX', confidence: 'high', note: null, source: 'https://www.fda.gov/x' };
const fixture = [
  { id: 'shownone', generic: 'Shownone', usAlt: null, cls: 'C', atc: 'X01', countries: { US: entry } },
  { id: 'hiddenone', generic: 'Hiddenone', usAlt: null, cls: 'C', atc: 'X02', hidden: true, countries: { US: entry } },
];

describe('confidence-report', () => {
  it('leaves hidden medicines out of the report', () => {
    const root = process.cwd();
    const sha = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
    const real = path.join(root, 'research/confidence-by-country.md');
    const before = sha(real);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'confidence-'));
    try {
      fs.mkdirSync(path.join(dir, 'scripts'));
      fs.mkdirSync(path.join(dir, 'src/data'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'research'));
      fs.copyFileSync(path.join(root, 'scripts/confidence-report.mjs'), path.join(dir, 'scripts/confidence-report.mjs'));
      fs.writeFileSync(path.join(dir, 'src/data/drugs.json'), JSON.stringify(fixture));
      execFileSync(process.execPath, ['scripts/confidence-report.mjs'], { cwd: dir, encoding: 'utf8' });
      const report = fs.readFileSync(path.join(dir, 'research/confidence-by-country.md'), 'utf8');
      expect(report).toContain('Shownone');
      expect(report).not.toContain('Hiddenone');
      expect(report).not.toContain('hiddenone');
      expect(sha(real)).toBe(before);
    } finally {
      fs.rmSync(dir, { recursive: true });
    }
  });
});

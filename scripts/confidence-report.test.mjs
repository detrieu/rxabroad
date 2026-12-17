import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const sha = (f) => (fs.existsSync(f) ? crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') : null);
const realReport = path.join(root, 'research/confidence-by-country.md');
const realCsv = path.join(root, 'research/proposals/unsourced-high.csv');
const HEADER = 'country,drug,brand,status,source,decision\r\n';

function runReport(fixture, { existingCsv } = {}) {
  const before = [sha(realReport), sha(realCsv)];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'confidence-'));
  try {
    fs.mkdirSync(path.join(dir, 'scripts/proposals'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'scripts/verify'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'src/data'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'research/proposals'), { recursive: true });
    fs.copyFileSync(path.join(root, 'scripts/confidence-report.mjs'), path.join(dir, 'scripts/confidence-report.mjs'));
    fs.copyFileSync(path.join(root, 'scripts/proposals/lib.mjs'), path.join(dir, 'scripts/proposals/lib.mjs'));
    fs.copyFileSync(path.join(root, 'scripts/verify/lib.mjs'), path.join(dir, 'scripts/verify/lib.mjs'));
    fs.writeFileSync(path.join(dir, 'src/data/drugs.json'), JSON.stringify(fixture));
    const csvPath = path.join(dir, 'research/proposals/unsourced-high.csv');
    if (existingCsv !== undefined) fs.writeFileSync(csvPath, existingCsv);
    const stdout = execFileSync(process.execPath, ['scripts/confidence-report.mjs'], { cwd: dir, encoding: 'utf8' });
    const report = fs.readFileSync(path.join(dir, 'research/confidence-by-country.md'), 'utf8');
    const csv = fs.existsSync(csvPath) ? fs.readFileSync(csvPath, 'utf8') : null;
    expect([sha(realReport), sha(realCsv)]).toEqual(before);
    return { report, csv, stdout };
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
}

const mk = (over) => ({ brand: 'B', status: 'RX', confidence: 'high', note: null, source: null, ...over });
const drug = (id, countries, extra = {}) => ({ id, generic: id[0].toUpperCase() + id.slice(1), usAlt: null, cls: 'C', atc: 'X01', countries, ...extra });

describe('confidence-report', () => {
  it('leaves hidden medicines out of the report', () => {
    const entry = mk({ source: 'https://www.fda.gov/x' });
    const { report, csv } = runReport([
      drug('shownone', { US: entry }),
      drug('hiddenone', { US: mk() }, { hidden: true }),
    ]);
    expect(report).toContain('Shownone');
    expect(report).not.toContain('Hiddenone');
    expect(report).not.toContain('hiddenone');
    expect(csv).not.toContain('hiddenone');
  });

  it('counts registry hosts as official', () => {
    const urls = {
      VN: 'https://dichvucong.dav.gov.vn/congbothuoc/index',
      MA: 'https://www.ammps.gov.ma/x',
      TR: 'https://www.titck.gov.tr/x',
      AE: 'https://www.doh.gov.ae/en/resources/drug-search-page',
      IE: 'https://www.hpra.ie/find-a-medicine',
      NL: 'https://www.geneesmiddeleninformatiebank.nl/nl/rvg127861',
      KR: 'https://nedrug.mfds.go.kr/pbp/x',
      AU: 'https://www.healthterminologies.gov.au/',
    };
    const countries = Object.fromEntries(Object.entries(urls).map(([c, url]) => [c, mk({ verified: { url } })]));
    countries.US = mk({ source: 'https://www.example-pharmacy.com/x' });
    const { report } = runReport([drug('multi', countries)]);
    for (const h of ['dichvucong.dav.gov.vn', 'ammps.gov.ma', 'titck.gov.tr', 'doh.gov.ae', 'hpra.ie', 'geneesmiddeleninformatiebank.nl', 'nedrug.mfds.go.kr', 'healthterminologies.gov.au']) {
      expect(report).toContain(`T1 [${h}]`);
    }
    expect(report.match(/T3 \[[^\]]*\]/g)).toEqual(['T3 [example-pharmacy.com]']);
  });

  it('lists unsourced high-confidence entries in the sheet', () => {
    const { report, csv } = runReport([
      drug('alpha', { US: mk({ brand: 'Foo, "Bar"' }) }),
      drug('beta', {
        GB: mk(),
        US: mk({ confidence: 'medium' }),
        FR: mk({ source: 'https://www.ansm.sante.fr/x' }),
        DE: mk({ verified: { url: 'https://portal.bfarm.de/x' } }),
      }),
      drug('gone', { US: mk() }, { hidden: true }),
      drug('greek', { GR: mk() }),
    ]);
    expect(csv).toBe(`${HEADER}GB,beta,B,RX,,\r\nUS,alpha,"Foo, ""Bar""",RX,,\r\n`);
    const all = report.split('\n').find((l) => l.startsWith('| | **All**')).split('|').map((c) => c.trim());
    // columns: '', '', All, score, high, med, low, T1, T2, T3, none, highUnsourced, ...
    expect(Number(all[11])).toBe(2);
  });

  it("keeps the pharmacist's marks", () => {
    const fx = [drug('alpha', { US: mk() })];
    const marked = `${HEADER}US,alpha,B,RX,,approve\r\n`;
    const kept = runReport(fx, { existingCsv: marked });
    expect(kept.csv).toBe(marked);
    expect(kept.report).toContain('Alpha');
    expect(kept.stdout).toContain("has the pharmacist's marks");

    const unmarked = runReport(fx, { existingCsv: `${HEADER}US,old,B,RX,,\r\n` });
    expect(unmarked.csv).toBe(`${HEADER}US,alpha,B,RX,,\r\n`);
  });
  it('writes only the header when nothing qualifies', () => {
    const { csv } = runReport([drug('alpha', { US: mk({ source: 'https://www.fda.gov/x' }) })]);
    expect(csv).toBe(HEADER);
  });

  it('quotes newlines and writes non-ASCII without a BOM', () => {
    const { csv } = runReport([drug('alpha', { KR: mk({ brand: 'Tylenol\n타이레놀' }), TR: mk({ brand: 'Parol (ağrı)' }) })]);
    expect(csv.charCodeAt(0)).not.toBe(0xfeff);
    expect(csv).toBe(`${HEADER}KR,alpha,"Tylenol\n타이레놀",RX,,\r\nTR,alpha,Parol (ağrı),RX,,\r\n`);
  });

  it('leaves an unparseable sheet alone', () => {
    const bad = 'not,the,right,header\r\nx,y\r\n';
    const r = runReport([drug('alpha', { US: mk() })], { existingCsv: bad });
    expect(r.csv).toBe(bad);
    expect(r.stdout).toContain("has the pharmacist's marks");
    expect(r.report).toContain('Alpha');
  });

  it('keeps a sheet whose source column is filled', () => {
    const marked = `${HEADER}US,alpha,B,RX,https://www.fda.gov/x,\r\n`;
    const r = runReport([drug('alpha', { US: mk() })], { existingCsv: marked });
    expect(r.csv).toBe(marked);
  });
});

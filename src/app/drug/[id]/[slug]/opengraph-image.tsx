import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { CountryCode, Drug } from '@/data/types';
import { shareCard } from '@/lib/share-card';
import { SITE_NAME } from '@/lib/site';
import AE from 'country-flag-icons/string/3x2/AE';
import GR from 'country-flag-icons/string/3x2/GR';
import ID from 'country-flag-icons/string/3x2/ID';
import AU from 'country-flag-icons/string/3x2/AU';
import CA from 'country-flag-icons/string/3x2/CA';
import DE from 'country-flag-icons/string/3x2/DE';
import ES from 'country-flag-icons/string/3x2/ES';
import ET from 'country-flag-icons/string/3x2/ET';
import FR from 'country-flag-icons/string/3x2/FR';
import GB from 'country-flag-icons/string/3x2/GB';
import IE from 'country-flag-icons/string/3x2/IE';
import IN from 'country-flag-icons/string/3x2/IN';
import IT from 'country-flag-icons/string/3x2/IT';
import JP from 'country-flag-icons/string/3x2/JP';
import KR from 'country-flag-icons/string/3x2/KR';
import MA from 'country-flag-icons/string/3x2/MA';
import MX from 'country-flag-icons/string/3x2/MX';
import NL from 'country-flag-icons/string/3x2/NL';
import PT from 'country-flag-icons/string/3x2/PT';
import SG from 'country-flag-icons/string/3x2/SG';
import TR from 'country-flag-icons/string/3x2/TR';
import US from 'country-flag-icons/string/3x2/US';
import VN from 'country-flag-icons/string/3x2/VN';

const FLAG_SVG = { AE, AU, CA, DE, ES, ET, FR, GB, GR, ID, IE, IN, IT, JP, KR, MA, MX, NL, PT, SG, TR, US, VN } satisfies Record<CountryCode, string>;

const geist = await readFile(join(process.cwd(), 'src/assets/fonts/Geist-Regular.ttf'));
const drugs = JSON.parse(await readFile(join(process.cwd(), 'src/data/drugs.json'), 'utf8')) as Drug[];

export const alt = SITE_NAME;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Render each image on its first request, never at build.
export function generateStaticParams() {
  return [];
}

export default async function Image({ params }: { params: Promise<{ id: string; slug: string }> }): Promise<Response> {
  const { id, slug } = await params;
  const card = shareCard(drugs, id, slug);
  if (!card) return new Response('Not found', { status: 404 });
  const { generic, country, statusLabel, checked } = card;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: '#1b2a57',
          color: '#f7f1e6',
          fontFamily: 'Geist',
        }}
      >
        <div style={{ display: 'flex', fontSize: 36, color: '#e3b95b' }}>{SITE_NAME}</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: generic.length > 22 ? 64 : 88, lineHeight: 1.05 }}>{generic}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 28 }}>
            <img
              alt=""
              width={96}
              height={64}
              src={`data:image/svg+xml;base64,${Buffer.from(FLAG_SVG[country.code]).toString('base64')}`}
              style={{ borderRadius: 6 }}
            />
            <div style={{ display: 'flex', fontSize: 56 }}>{country.name}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <div
            style={{
              display: 'flex',
              border: '3px solid #e3b95b',
              borderRadius: 999,
              padding: '12px 28px',
              fontSize: 36,
            }}
          >
            {statusLabel}
          </div>
          {checked && <div style={{ display: 'flex', fontSize: 32, opacity: 0.8 }}>{checked}</div>}
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: 'Geist', data: geist, style: 'normal', weight: 400 }] },
  );
}

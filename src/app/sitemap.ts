import type { MetadataRoute } from 'next';
import { COUNTRIES, DRUGS, SYMPTOMS } from '@/data';
import { indexableDrugCountryPaths } from '@/lib/indexing';
import { SITE_URL } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/banned-or-controlled`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${SITE_URL}/how-we-check`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/consumer-health-data`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/my-meds`, changeFrequency: 'monthly', priority: 0.5 },
    ...DRUGS.map((d) => ({ url: `${SITE_URL}/drug/${d.id}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
    ...COUNTRIES.map((c) => ({ url: `${SITE_URL}/country/${c.slug}`, changeFrequency: 'monthly' as const, priority: 0.8 })),
    ...indexableDrugCountryPaths(DRUGS, COUNTRIES).map((p) => ({
      url: `${SITE_URL}${p}`,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
    ...SYMPTOMS.map((s) => ({ url: `${SITE_URL}/symptom/${s.id}`, changeFrequency: 'monthly' as const, priority: 0.7 })),
  ];
}

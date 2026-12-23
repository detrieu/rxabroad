import { Suspense } from 'react';
import { Formulary, FormularyView } from '@/components/Formulary';
import { JsonLd } from '@/components/JsonLd';
import { websiteJsonLd } from '@/lib/json-ld';

export default function Home() {
  return (
    <main>
      <JsonLd data={websiteJsonLd()} />
      {/* The fallback is the unfiltered list, so the prerendered HTML names and links every essential medicine;
          the URL-aware version takes over on the client. */}
      <Suspense fallback={<FormularyView />}>
        <Formulary />
      </Suspense>
    </main>
  );
}

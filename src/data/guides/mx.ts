import type { CountryGuide } from './types';

const RIS = 'https://www.salud.gob.mx/unidades/cdi/nom/compi/ris.html';
const CONSULATE = 'https://consulmex.sre.gob.mx/montreal/es/viaje-a-mexico/396-que-puedo-llevar-en-mi-viaje-a-mexico';

export const MX_GUIDE: CountryGuide = {
  intro: 'Mexico asks you to show customs a prescription for controlled medicines, and to bring only what you need for your stay.',
  source: RIS,
  sections: [
    {
      title: 'Narcotics and psychotropics',
      body: 'Show customs your prescription, or a permit from the health authority of the country you travel from.',
      link: { label: 'Mexican health regulations (Reglamento de Insumos para la Salud), article 55', href: RIS },
    },
    {
      title: 'Other prescription medicines',
      body: 'Bring only what you need for your stay. Carry the prescription and your doctor’s contact details or licence number.',
      link: { label: 'Mexican consulate: what you can bring to Mexico', href: CONSULATE },
    },
    {
      title: 'Medicines without a prescription',
      body: 'Bring only what you need for your stay.',
      link: { label: 'Mexican consulate: what you can bring to Mexico', href: CONSULATE },
    },
  ],
};

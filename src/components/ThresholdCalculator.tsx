'use client';

import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatGrams, parsePositive, totalActiveMg } from '@/lib/threshold';

const LABEL = 'text-muted-foreground mb-1.5 block font-mono text-[0.65rem] tracking-[0.2em] uppercase';

export function ThresholdCalculator({ thresholdMg, className }: { thresholdMg: number; className?: string }) {
  const id = useId();
  const [dose, setDose] = useState('');
  const [perDay, setPerDay] = useState('');
  const [days, setDays] = useState('');

  const d = parsePositive(dose);
  const p = parsePositive(perDay);
  const n = parsePositive(days);
  const filled = d !== null && p !== null && n !== null;

  const fields = [
    { key: 'dose', label: 'Dose (mg)', value: dose, set: setDose },
    { key: 'perDay', label: 'Doses a day', value: perDay, set: setPerDay },
    { key: 'days', label: 'Days', value: days, set: setDays },
  ];

  return (
    <div className={cn('grid gap-3', className)}>
      <div className="grid gap-3 sm:grid-cols-3">
        {fields.map((f) => (
          <div key={f.key}>
            <label htmlFor={`${id}-${f.key}`} className={LABEL}>{f.label}</label>
            <Input
              id={`${id}-${f.key}`}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={f.value}
              onChange={(e) => f.set(e.target.value)}
            />
          </div>
        ))}
      </div>
      <p aria-live="polite" className="text-[0.82rem] leading-relaxed">
        {filled && `Total for your trip: ${formatGrams(totalActiveMg(d, p, n))} g. Limit without a permit: ${formatGrams(thresholdMg)} g.`}
      </p>
    </div>
  );
}

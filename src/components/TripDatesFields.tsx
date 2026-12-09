'use client';

import { useTripDates } from '@/lib/my-meds';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const LABEL = 'text-muted-foreground mb-1.5 block font-mono text-[0.65rem] tracking-[0.2em] uppercase';

/** Departure date and trip length, stored in this browser and shared by the home checker and the travel card. */
export function TripDatesFields({ idPrefix, className }: { idPrefix: string; className?: string; tone?: 'card' }) {
  const [t, set] = useTripDates();
  return (
    <div className={cn('grid grid-cols-2 gap-3', className)}>
      <div>
        <label htmlFor={`${idPrefix}-depart`} className={LABEL}>Departure date</label>
        <Input
          id={`${idPrefix}-depart`}
          type="date"
          value={t.depart ?? ''}
          onChange={(e) => set({ ...t, depart: e.target.value || null })}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-days`} className={LABEL}>Trip length (days)</label>
        <Input
          id={`${idPrefix}-days`}
          type="number"
          inputMode="numeric"
          min={1}
          max={365}
          step={1}
          value={t.days ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            const n = Number(v);
            set({ ...t, days: v !== '' && Number.isInteger(n) && n >= 1 && n <= 365 ? n : null });
          }}
        />
      </div>
    </div>
  );
}

import type { ReactNode } from 'react';
import { BanIcon, ShieldAlertIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const STYLE = {
  BANNED: { icon: BanIcon, ink: 'text-ink-banned bg-ink-banned/8 border-ink-banned/30' },
  CONTROLLED: { icon: ShieldAlertIcon, ink: 'text-ink-controlled bg-ink-controlled/8 border-ink-controlled/30' },
};

/** The banned or controlled warning on the travel card and the drug page. Each passes its own size and links. */
export function CautionBox({ caution, className, children }: { caution: keyof typeof STYLE; className?: string; children: ReactNode }) {
  const { icon: Icon, ink } = STYLE[caution];
  return (
    <p className={cn('flex gap-2 rounded-lg border px-3', ink, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

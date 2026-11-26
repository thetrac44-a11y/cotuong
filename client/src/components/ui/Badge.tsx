import type { ReactNode } from 'react';

type BadgeTone = 'crimson' | 'gold' | 'jade' | 'neutral' | 'danger';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  crimson: 'bg-[#B83A2F]/10 text-[#B83A2F]',
  gold: 'bg-[#A67C3D]/14 text-[#7D5B27]',
  jade: 'bg-[#3D7A5A]/12 text-[#2E6247]',
  neutral: 'bg-[#76583A]/10 text-[#756654]',
  danger: 'bg-[#B83A2F]/12 text-[#9F3026]',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium',
        toneClasses[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </span>
  );
}

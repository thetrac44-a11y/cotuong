import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padded?: boolean;
  elevated?: boolean;
}

/**
 * Restrained parchment surface container — use sparingly only when grouping is truly needed.
 */
export function Card({
  children,
  padded = true,
  elevated = false,
  className = '',
  ...props
}: CardProps) {
  return (
    <div
      className={[
        'rounded-xl border border-[#76583A]/15',
        elevated ? 'bg-[#EFE6D5]' : 'bg-[#E9DDC7]/65',
        padded ? 'p-5' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

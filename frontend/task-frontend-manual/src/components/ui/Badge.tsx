import type { ReactNode } from 'react';

export type BadgeColor = 'emerald' | 'amber' | 'red' | 'blue' | 'slate';

interface BadgeProps {
  color?: BadgeColor;
  className?: string;
  children: ReactNode;
}

const BADGE_CLASSES: Record<BadgeColor, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-rose-50/75 text-rose-600/90 ring-rose-200/75',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  slate: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function Badge({ color = 'slate', className = '', children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${BADGE_CLASSES[color]} ${className}`}
    >
      {children}
    </span>
  );
}

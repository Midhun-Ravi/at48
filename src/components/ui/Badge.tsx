import type React from 'react';

export type BadgeTone = 'neutral' | 'brand' | 'comfortable' | 'tight' | 'blocker';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps {
  tone?: BadgeTone;
  size?: BadgeSize;
  icon?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-peach border border-border text-ink',
  brand: 'bg-surface-peach border border-border text-brand-strong',
  comfortable: 'bg-verdict-comfortable-bg border border-verdict-comfortable-border text-verdict-comfortable',
  tight: 'bg-verdict-tight-bg border border-verdict-tight-border text-verdict-tight',
  blocker: 'bg-verdict-blocker-bg border border-verdict-blocker-border text-verdict-blocker',
};

const SIZE_STYLES: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-xs font-bold rounded-md gap-1',
  md: 'px-3 py-1 text-xs font-bold rounded-full gap-1.5',
};

/** Compact semantic status or metadata pill using WCAG-verified palette and verdict tokens. */
export default function Badge({
  tone = 'neutral',
  size = 'sm',
  icon,
  className = '',
  children,
}: BadgeProps) {
  return (
    <span
      className={[
        'inline-flex items-center uppercase tracking-wider leading-tight',
        TONE_STYLES[tone],
        SIZE_STYLES[size],
        className,
      ].filter(Boolean).join(' ')}
    >
      {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

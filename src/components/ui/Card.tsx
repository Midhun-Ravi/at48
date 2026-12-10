import type React from 'react';

export type CardSurface = 'white' | 'peach' | 'cream';
export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLElement> {
  surface?: CardSurface;
  padding?: CardPadding;
  dashed?: boolean;
  as?: 'div' | 'section' | 'article';
  children?: React.ReactNode;
}

const SURFACE_STYLES: Record<CardSurface, string> = {
  white: 'bg-white shadow-sm',
  peach: 'bg-surface-peach shadow-2xs',
  cream: 'bg-surface-cream shadow-2xs',
};

const PADDING_STYLES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
};

/** Shared warm surface card container with tokenized border and elevation. */
export default function Card({
  surface = 'white',
  padding = 'md',
  dashed = false,
  as = 'div',
  className = '',
  children,
  ...props
}: CardProps) {
  const Tag = as;
  const borderClass = dashed
    ? 'border border-dashed border-border-strong'
    : 'border border-border';

  return (
    <Tag
      className={[
        'rounded-2xl',
        borderClass,
        SURFACE_STYLES[surface],
        PADDING_STYLES[padding],
        className,
      ].filter(Boolean).join(' ')}
      {...props}
    >
      {children}
    </Tag>
  );
}

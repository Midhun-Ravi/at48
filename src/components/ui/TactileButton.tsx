import React from 'react';
import { Link } from 'react-router';

export type TactileButtonVariant =
  | 'primary'
  | 'secondary'
  | 'forest'
  | 'marine'
  | 'sage'
  | 'terracotta'
  | 'success'
  | 'warning'
  | 'danger'
  | 'ghost';

export type TactileButtonSize = 'sm' | 'md' | 'lg';

export interface TactileButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: TactileButtonVariant;
  size?: TactileButtonSize;
  to?: string;
  href?: string;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_STYLES: Record<string, {
  base: string;
  depth: string;
  active: string;
}> = {
  primary: {
    base: 'bg-brand-strong text-white hover:bg-brand-strong-hover',
    depth: 'border-b-[3px] border-brand-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  terracotta: {
    base: 'bg-brand-strong text-white hover:bg-brand-strong-hover',
    depth: 'border-b-[3px] border-brand-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  forest: {
    base: 'bg-ink text-white hover:bg-ink-hover',
    depth: 'border-b-[3px] border-ink-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  marine: {
    // Aliased to forest for warm palette consistency
    base: 'bg-ink text-white hover:bg-ink-hover',
    depth: 'border-b-[3px] border-ink-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  secondary: {
    base: 'bg-white text-ink border border-border hover:bg-surface-cream',
    depth: 'border-b-[3px] border-b-border-strong shadow-xs',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  sage: {
    base: 'bg-sage-strong text-white hover:bg-sage-hover',
    depth: 'border-b-[3px] border-sage-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  success: {
    base: 'bg-status-success text-white hover:bg-status-success-hover',
    depth: 'border-b-[3px] border-status-success-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  warning: {
    base: 'bg-status-warning text-white hover:bg-status-warning-hover',
    depth: 'border-b-[3px] border-status-warning-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  danger: {
    base: 'bg-status-danger text-white hover:bg-status-danger-hover',
    depth: 'border-b-[3px] border-status-danger-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  ghost: {
    base: 'bg-transparent text-ink hover:bg-surface-peach-strong/50 border border-transparent',
    depth: 'border-b-[2px] border-b-transparent',
    active: 'active:bg-surface-peach-active',
  },
};

const SIZE_STYLES: Record<TactileButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs font-bold rounded-lg gap-1.5',
  md: 'px-4 py-2 text-sm font-bold rounded-xl gap-2',
  lg: 'px-6 py-3 text-base font-extrabold rounded-xl gap-2.5',
};

export default function TactileButton({
  variant = 'primary',
  size = 'md',
  to,
  href,
  fullWidth = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  children,
  ...props
}: TactileButtonProps) {
  const vStyle = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const sStyle = SIZE_STYLES[size];

  const commonClasses = [
    'inline-flex items-center justify-center select-none font-sans',
    'transition-all duration-75 ease-out cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2',
    'motion-reduce:transform-none motion-reduce:transition-none',
    vStyle.base,
    vStyle.depth,
    disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : vStyle.active,
    sStyle,
    fullWidth ? 'w-full' : '',
    className,
  ].filter(Boolean).join(' ');

  const content = (
    <>
      {leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>}
      <span>{children}</span>
      {rightIcon && <span className="inline-flex shrink-0 items-center">{rightIcon}</span>}
    </>
  );

  if (to && !disabled) {
    return (
      <Link to={to} className={commonClasses} role="button">
        {content}
      </Link>
    );
  }

  if (href && !disabled) {
    return (
      <a href={href} className={commonClasses} role="button">
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={commonClasses}
      disabled={disabled}
      {...props}
    >
      {content}
    </button>
  );
}

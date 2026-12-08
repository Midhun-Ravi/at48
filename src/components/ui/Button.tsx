import React from 'react';
import { Link } from 'react-router';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'forest'
  | 'ghost'
  | 'whatsapp';

export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonTouchTarget = 'preserve' | 'min-44' | 'compact-44';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  touchTarget?: ButtonTouchTarget;
  to?: string;
  href?: string;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
}

const VARIANT_STYLES: Record<ButtonVariant, {
  base: string;
  depth: string;
  active: string;
}> = {
  primary: {
    base: 'bg-brand-strong text-white hover:bg-brand-strong-hover',
    depth: 'border-b-[3px] border-brand-depth shadow-sm',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  secondary: {
    base: 'bg-white text-ink border border-border-strong hover:bg-surface-cream',
    depth: 'border-b-[3px] border-b-border-strong shadow-xs',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  forest: {
    base: 'bg-surface-peach text-ink border border-border-strong hover:bg-surface-peach-strong',
    depth: 'border-b-[3px] border-b-border-strong shadow-xs',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
  ghost: {
    base: 'bg-transparent text-ink hover:bg-surface-peach-strong/50 border border-transparent',
    depth: 'border-b-[2px] border-b-transparent',
    active: 'active:bg-surface-peach-active',
  },
  whatsapp: {
    base: 'bg-whatsapp text-whatsapp-ink hover:bg-whatsapp-hover',
    depth: 'border-b-[3px] border-ink-depth/30 shadow-xs',
    active: 'active:translate-y-[2px] active:border-b-[1px]',
  },
};

const SIZE_STYLES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 type-label font-semibold rounded-lg gap-1.5',
  md: 'px-4 py-2 type-body font-semibold rounded-xl gap-2',
  lg: 'px-6 py-3 type-title font-semibold rounded-xl gap-2.5',
};

const TOUCH_TARGET_STYLES: Record<ButtonTouchTarget, string> = {
  preserve: '',
  'min-44': 'min-h-[44px]',
  'compact-44':
    "relative after:content-[''] after:absolute after:left-1/2 after:top-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:min-h-[44px] after:min-w-[44px] after:w-full after:h-full",
};

/** Accessible interactive button/link primitive implementing @48 variants, keyboard focus rings, and 44px touch hit areas. */
export default function Button({
  variant = 'primary',
  size = 'md',
  touchTarget = 'min-44',
  to,
  href,
  fullWidth = false,
  leftIcon,
  rightIcon,
  className = '',
  disabled,
  children,
  ref,
  ...props
}: ButtonProps) {
  const vStyle = VARIANT_STYLES[variant] || VARIANT_STYLES.primary;
  const sStyle = SIZE_STYLES[size];
  const tStyle = TOUCH_TARGET_STYLES[touchTarget];

  const commonClasses = [
    'inline-flex items-center justify-center select-none font-sans',
    'transition-all duration-75 ease-out cursor-pointer',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-strong focus-visible:ring-offset-2 focus-visible:ring-offset-white',
    'motion-reduce:transform-none motion-reduce:transition-none',
    vStyle.base,
    vStyle.depth,
    disabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : vStyle.active,
    sStyle,
    tStyle,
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
      ref={ref}
      type="button"
      className={commonClasses}
      disabled={disabled}
      {...props}
    >
      {content}
    </button>
  );
}

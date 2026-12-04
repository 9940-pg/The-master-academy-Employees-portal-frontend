import React from 'react';
import { ArrowRight } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'destructive' | 'ghost';
  size?: 'md' | 'sm' | 'lg';
  withArrow?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  withArrow,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const showArrow = withArrow ?? variant === 'primary';
  const heightCls =
    size === 'sm'
      ? 'min-h-[44px] sm:min-h-0 sm:h-9 px-4 text-xs'
      : size === 'lg'
        ? 'min-h-[48px] px-6 text-sm'
        : 'min-h-[44px] px-6 text-sm';

  const variantCls =
    variant === 'primary'
      ? 'academy-btn-primary'
      : variant === 'secondary'
        ? 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-academy-border bg-transparent text-academy-text font-semibold hover:border-academy-primary hover:bg-white/[0.04] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent disabled:opacity-45 disabled:cursor-not-allowed'
        : variant === 'destructive'
          ? 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full bg-red-600/90 text-white font-semibold hover:bg-red-500 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-45 disabled:cursor-not-allowed'
          : 'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-academy-muted font-medium hover:text-academy-text hover:bg-white/[0.04] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent disabled:opacity-45';

  return (
    <button
      {...props}
      className={`group ${variantCls} ${heightCls} ${className}`}
    >
      <span>{children}</span>
      {showArrow && (
        <ArrowRight
          className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]"
          aria-hidden="true"
        />
      )}
    </button>
  );
}


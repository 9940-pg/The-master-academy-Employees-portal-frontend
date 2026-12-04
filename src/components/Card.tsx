import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  clickable?: boolean;
  padding?: 'md' | 'lg' | 'none';
}

export function Card({
  clickable = false,
  padding = 'lg',
  className = '',
  children,
  ...props
}: CardProps) {
  const padClass = padding === 'none' ? '' : padding === 'md' ? 'p-5' : 'p-6';
  const interactiveClass = clickable
    ? 'cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:border-academy-primary/65 hover:shadow-glowSm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent'
    : '';

  return (
    <div {...props} className={`academy-card ${padClass} ${interactiveClass} ${className}`}>
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionTo?: string;
  onActionClick?: () => void;
  rightElement?: React.ReactNode;
  className?: string;
}

export function CardHeader({
  title,
  subtitle,
  actionLabel,
  actionTo,
  onActionClick,
  rightElement,
  className = '',
}: CardHeaderProps) {
  return (
    <div className={`flex items-start justify-between gap-3 mb-4 ${className}`}>
      <div className="min-w-0">
        <h2 className="text-[15px] font-bold text-academy-text tracking-tight truncate">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-academy-muted mt-0.5 truncate">{subtitle}</p>
        )}
      </div>

      {rightElement
        ? rightElement
        : actionLabel &&
          (actionTo ? (
            <Link
              to={actionTo}
              className="group inline-flex items-center gap-1 text-xs font-semibold text-academy-accent hover:text-white transition-colors shrink-0"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-[2px]" />
            </Link>
          ) : onActionClick ? (
            <button
              type="button"
              onClick={onActionClick}
              className="group inline-flex items-center gap-1 text-xs font-semibold text-academy-accent hover:text-white transition-colors shrink-0"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-[2px]" />
            </button>
          ) : null)}
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  deltaText?: string | null;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  sparkline?: React.ReactNode;
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  icon,
  deltaText,
  deltaTone = 'neutral',
  sparkline,
  onClick,
}: StatCardProps) {
  const deltaClass =
    deltaTone === 'positive'
      ? 'text-academy-pill-greenText'
      : deltaTone === 'negative'
        ? 'text-red-400'
        : 'text-academy-muted';

  const content = (
    <div className="flex flex-col justify-between h-full gap-4">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-academy-muted leading-snug">
          {label}
        </span>
        <span className="w-10 h-10 rounded-xl bg-academy-pill-purpleBg border border-academy-border flex items-center justify-center text-[#c4b5fd] shrink-0">
          {icon}
        </span>
      </div>

      <div>
        <div className="flex items-end justify-between gap-2">
          <div className="text-[30px] leading-none font-extrabold text-academy-text tracking-tight tabular-nums">
            {value}
          </div>
          {sparkline}
        </div>
        {deltaText && (
          <p className={`text-[11px] font-medium mt-2 ${deltaClass}`}>{deltaText}</p>
        )}
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="academy-card p-6 text-left h-full w-full cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:border-academy-primary/65 hover:shadow-glowSm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent"
      >
        {content}
      </button>
    );
  }

  return <Card className="h-full">{content}</Card>;
}


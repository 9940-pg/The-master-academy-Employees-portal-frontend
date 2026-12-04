import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function PageSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading content">
      <div className="h-9 w-56 rounded-xl academy-shimmer" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, i) => (
          <div key={i} className="h-28 academy-card p-5 space-y-3">
            <div className="h-3 w-24 rounded academy-shimmer" />
            <div className="h-7 w-16 rounded academy-shimmer" />
          </div>
        ))}
      </div>
      <div className="h-64 academy-card p-6 space-y-3">
        <div className="h-4 w-40 rounded academy-shimmer" />
        <div className="h-10 w-full rounded-xl academy-shimmer" />
        <div className="h-10 w-full rounded-xl academy-shimmer" />
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="academy-card p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-3.5">
      <div className="relative flex items-center justify-center">
        <svg
          width="76"
          height="52"
          viewBox="0 0 76 52"
          fill="none"
          aria-hidden="true"
          className="opacity-45"
        >
          <ellipse cx="38" cy="44" rx="28" ry="5" fill="#8749df" fillOpacity="0.22" />
          <rect x="14" y="8" width="48" height="30" rx="8" stroke="#8b5cf6" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
        </svg>
        <div className="absolute w-11 h-11 rounded-full bg-academy-pill-purpleBg border border-academy-border text-academy-accent flex items-center justify-center shadow-glowSm">
          {icon}
        </div>
      </div>
      <h3 className="text-base font-bold text-academy-text">{title}</h3>
      <p className="text-xs sm:text-sm text-academy-muted max-w-md">{description}</p>
      {actionLabel && onAction && (
        <div className="pt-1">
          <Button type="button" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export function ErrorState({
  message = 'Something went wrong while loading this view.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="academy-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-red-500/30">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-bold text-academy-text">Could not load data</h3>
          <p className="text-xs text-academy-muted mt-1">{message}</p>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          withArrow={false}
          onClick={onRetry}
          className="self-start sm:self-auto"
        >
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </span>
        </Button>
      )}
    </div>
  );
}

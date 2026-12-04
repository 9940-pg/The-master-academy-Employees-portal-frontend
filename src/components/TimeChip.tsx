import { Clock } from 'lucide-react';
import { formatTimeRangeWithIst } from '../lib/classWindow';
import { useAuth } from '../context/AuthContext';

interface TimeChipProps {
  startTime?: string | null;
  endTime?: string | null;
  startsAtUtc?: string | Date | null;
  endsAtUtc?: string | Date | null;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function TimeChip({
  startTime,
  endTime,
  startsAtUtc,
  endsAtUtc,
  label,
  compact = false,
  className = '',
}: TimeChipProps) {
  const { user } = useAuth();
  const timeFormat = user?.settings?.timeFormat || '12h';

  const text =
    label ||
    formatTimeRangeWithIst({
      startTime,
      endTime,
      startsAtUtc,
      endsAtUtc,
      timeFormat,
    });

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-academy-pill-purpleBg border border-academy-border/80 font-semibold text-academy-accent tabular-nums ${
        compact ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${className}`}
    >
      <Clock className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 text-[#c4b5fd]`} />
      <span>{text}</span>
    </span>
  );
}


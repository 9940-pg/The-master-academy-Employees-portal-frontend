import { formatInTimeZone } from 'date-fns-tz';
import { formatDistanceToNow } from 'date-fns';

export const IST_TZ = 'Asia/Kolkata';

export function formatIstDate(date: string | Date, pattern = 'dd MMM yyyy'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return formatInTimeZone(d, IST_TZ, pattern);
}

export function formatIstTimeRange(
  startHHmm: string,
  endHHmm: string,
  timeFormat: '12h' | '24h' = '12h',
): string {
  if (timeFormat === '24h') {
    return `${startHHmm} – ${endHHmm} IST`;
  }
  const to12 = (hhmm: string) => {
    const [hStr, mStr] = hhmm.split(':');
    const h = Number(hStr);
    const suffix = h >= 12 ? 'PM' : 'AM';
    const hr12 = h % 12 === 0 ? 12 : h % 12;
    return `${hr12}:${mStr} ${suffix}`;
  };
  return `${to12(startHHmm)} – ${to12(endHHmm)} IST`;
}

export function formatRelativeTime(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return formatDistanceToNow(d, { addSuffix: true });
}

export function getTodayIstDateInput(): string {
  return formatInTimeZone(new Date(), IST_TZ, 'yyyy-MM-dd');
}

export interface FormattedDateTimeParts {
  dateLabel: string;
  timeLabel: string;
  combinedLabel: string;
  isoString: string;
}

/**
 * Formats an ISO/UTC date cleanly for display across Trainer & Student portals,
 * matching "Date: 05 December 2026" and "Time: 12:45 PM" (or 24h per user setting)
 * in the user's configured browser timezone (falling back to IST if unavailable).
 */
export function formatReadableDateTime(
  dateInput: string | Date | null | undefined,
  timeFormat: '12h' | '24h' = '12h',
): FormattedDateTimeParts | null {
  if (!dateInput) return null;
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return null;

  let timeZone: string | undefined;
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || IST_TZ;
  } catch {
    timeZone = IST_TZ;
  }

  const dateLabel = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone,
  }).format(d);

  const timeLabel = new Intl.DateTimeFormat('en-US', {
    hour: timeFormat === '24h' ? '2-digit' : 'numeric',
    minute: '2-digit',
    hour12: timeFormat !== '24h',
    timeZone,
  }).format(d);

  return {
    dateLabel,
    timeLabel,
    combinedLabel: `${dateLabel} · ${timeLabel}`,
    isoString: d.toISOString(),
  };
}

/**
 * Formats a consistent class cancellation summary showing reason, actor name/role, and exact date & time.
 */
export function formatCancellationSummary(opts: {
  cancelReason?: string | null;
  cancelledByLabel?: string | null;
  cancelledAt?: string | Date | null;
  cancelledAtIst?: string | null;
  timeFormat?: '12h' | '24h';
  prefix?: string;
}): string {
  const parts: string[] = [];
  if (opts.cancelReason) {
    parts.push(`${opts.prefix || 'Cancelled'}: ${opts.cancelReason}`);
  } else {
    parts.push(opts.prefix || 'Class cancelled');
  }
  if (opts.cancelledByLabel) {
    parts.push(`by ${opts.cancelledByLabel}`);
  }
  const dt = formatReadableDateTime(opts.cancelledAt, opts.timeFormat || '12h');
  if (dt) {
    parts.push(`on Date: ${dt.dateLabel}, Time: ${dt.timeLabel}`);
  } else if (opts.cancelledAtIst) {
    parts.push(`on ${opts.cancelledAtIst}`);
  }
  return parts.join(' · ');
}

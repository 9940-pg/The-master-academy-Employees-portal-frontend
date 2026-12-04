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

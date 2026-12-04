import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const IST_TZ = 'Asia/Kolkata';
export const JOIN_EARLY_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ClassWindowState =
  | 'NO_LINK'
  | 'UPCOMING'
  | 'STARTING_SOON'
  | 'LIVE'
  | 'ENDED';

export interface ClassWindowResult {
  state: ClassWindowState;
  label: string;
  countdownText: string | null;
  tooltip: string;
  canJoin: boolean;
  linkMissing: boolean;
  startsAtUtc: string | null;
  endsAtUtc: string | null;
}

function shiftIstDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d + deltaDays);
  const dt = new Date(utc);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatShortDuration(diffMs: number): string {
  const clamped = Math.max(0, diffMs);
  const totalSec = Math.ceil(clamped / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days >= 1) {
    return hrs > 0 ? `${days}d ${hrs}h` : `${days}d`;
  }
  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  if (mins > 0) {
    return `${mins}m`;
  }
  return `${secs}s`;
}

/**
 * Resolves an IST HH:mm - HH:mm schedule against `now` (in UTC),
 * safely rolling past midnight when endHHmm <= startHHmm.
 */
export function resolveIstScheduleWindow(
  startHHmm: string,
  endHHmm: string,
  now: Date = new Date(),
  explicitIstDate?: string,
): { startsAtUtc: string; endsAtUtc: string; crossesMidnight: boolean } {
  const todayIst = explicitIstDate || formatInTimeZone(now, IST_TZ, 'yyyy-MM-dd');
  const crossesMidnight = endHHmm <= startHHmm;

  if (!explicitIstDate && crossesMidnight) {
    const yesterdayIst = shiftIstDate(todayIst, -1);
    const yStart = fromZonedTime(`${yesterdayIst} ${startHHmm}:00`, IST_TZ);
    const yEnd = fromZonedTime(`${todayIst} ${endHHmm}:00`, IST_TZ);
    if (now.getTime() >= yStart.getTime() && now.getTime() <= yEnd.getTime()) {
      return {
        startsAtUtc: yStart.toISOString(),
        endsAtUtc: yEnd.toISOString(),
        crossesMidnight: true,
      };
    }
  }

  const start = fromZonedTime(`${todayIst} ${startHHmm}:00`, IST_TZ);
  const endDate = crossesMidnight ? shiftIstDate(todayIst, 1) : todayIst;
  let end = fromZonedTime(`${endDate} ${endHHmm}:00`, IST_TZ);
  if (end.getTime() <= start.getTime()) {
    end = new Date(end.getTime() + DAY_MS);
  }

  return {
    startsAtUtc: start.toISOString(),
    endsAtUtc: end.toISOString(),
    crossesMidnight,
  };
}

export interface ClassWindowInput {
  classLink?: string | null;
  startsAtUtc?: string | Date | null;
  endsAtUtc?: string | Date | null;
  startTime?: string | null;
  endTime?: string | null;
  now?: Date | number;
}

export function getClassWindowStatus({
  classLink,
  startsAtUtc,
  endsAtUtc,
  startTime,
  endTime,
  now = new Date(),
}: ClassWindowInput): ClassWindowResult {
  const nowDate = typeof now === 'number' ? new Date(now) : now;
  const nowMs = nowDate.getTime();
  const hasLink = Boolean(classLink && classLink.trim().length > 0);

  let resolvedStartIso: string | null = startsAtUtc
    ? typeof startsAtUtc === 'string'
      ? startsAtUtc
      : startsAtUtc.toISOString()
    : null;
  let resolvedEndIso: string | null = endsAtUtc
    ? typeof endsAtUtc === 'string'
      ? endsAtUtc
      : endsAtUtc.toISOString()
    : null;

  if ((!resolvedStartIso || !resolvedEndIso) && startTime && endTime) {
    const resolved = resolveIstScheduleWindow(startTime, endTime, nowDate);
    resolvedStartIso = resolved.startsAtUtc;
    resolvedEndIso = resolved.endsAtUtc;
  }

  if (!hasLink) {
    return {
      state: 'NO_LINK',
      label: 'No link yet',
      countdownText: null,
      tooltip: 'No meeting link has been attached to this batch yet',
      canJoin: false,
      linkMissing: true,
      startsAtUtc: resolvedStartIso,
      endsAtUtc: resolvedEndIso,
    };
  }

  if (!resolvedStartIso || !resolvedEndIso) {
    return {
      state: 'UPCOMING',
      label: 'Opens 10m before',
      countdownText: null,
      tooltip: 'Join activates 10 minutes before class start',
      canJoin: false,
      linkMissing: false,
      startsAtUtc: resolvedStartIso,
      endsAtUtc: resolvedEndIso,
    };
  }

  const startMs = new Date(resolvedStartIso).getTime();
  let endMs = new Date(resolvedEndIso).getTime();
  if (endMs <= startMs) {
    endMs += DAY_MS;
  }

  if (nowMs > endMs) {
    return {
      state: 'ENDED',
      label: 'Class ended',
      countdownText: 'Ended today',
      tooltip: 'This scheduled class session has ended',
      canJoin: false,
      linkMissing: false,
      startsAtUtc: resolvedStartIso,
      endsAtUtc: new Date(endMs).toISOString(),
    };
  }

  if (nowMs >= startMs) {
    const remaining = formatShortDuration(endMs - nowMs);
    return {
      state: 'LIVE',
      label: 'Join Live Class',
      countdownText: `Live · ${remaining} left`,
      tooltip: 'Class is currently live — click to open classroom',
      canJoin: true,
      linkMissing: false,
      startsAtUtc: resolvedStartIso,
      endsAtUtc: new Date(endMs).toISOString(),
    };
  }

  const diffToStart = startMs - nowMs;
  if (diffToStart <= JOIN_EARLY_MS) {
    const countdown = formatShortDuration(diffToStart);
    return {
      state: 'STARTING_SOON',
      label: 'Join Class',
      countdownText: `Starts in ${countdown}`,
      tooltip: `Starting in ${countdown} — classroom is ready`,
      canJoin: true,
      linkMissing: false,
      startsAtUtc: resolvedStartIso,
      endsAtUtc: new Date(endMs).toISOString(),
    };
  }

  const opensInMs = diffToStart - JOIN_EARLY_MS;
  const opensIn = formatShortDuration(opensInMs);
  return {
    state: 'UPCOMING',
    label: `Opens in ${opensIn}`,
    countdownText: `Starts in ${formatShortDuration(diffToStart)}`,
    tooltip: `Join opens 10 minutes before class (${opensIn} remaining)`,
    canJoin: false,
    linkMissing: false,
    startsAtUtc: resolvedStartIso,
    endsAtUtc: new Date(endMs).toISOString(),
  };
}

export function formatTimeRangeWithIst({
  startTime,
  endTime,
  startsAtUtc,
  endsAtUtc,
  timeFormat = '12h',
}: {
  startTime?: string | null;
  endTime?: string | null;
  startsAtUtc?: string | Date | null;
  endsAtUtc?: string | Date | null;
  timeFormat?: '12h' | '24h';
}): string {
  const pattern = timeFormat === '24h' ? 'HH:mm' : 'h:mm a';
  if (startsAtUtc && endsAtUtc) {
    const s = typeof startsAtUtc === 'string' ? new Date(startsAtUtc) : startsAtUtc;
    const e = typeof endsAtUtc === 'string' ? new Date(endsAtUtc) : endsAtUtc;
    const startLabel = formatInTimeZone(s, IST_TZ, timeFormat === '24h' ? 'HH:mm' : 'h:mm a');
    const endLabel = formatInTimeZone(e, IST_TZ, pattern);
    return `${startLabel} – ${endLabel} IST`;
  }
  if (startTime && endTime) {
    const { startsAtUtc: sIso, endsAtUtc: eIso } = resolveIstScheduleWindow(startTime, endTime);
    return formatTimeRangeWithIst({
      startsAtUtc: sIso,
      endsAtUtc: eIso,
      timeFormat,
    });
  }
  return '5:30 PM – 7:30 PM IST';
}


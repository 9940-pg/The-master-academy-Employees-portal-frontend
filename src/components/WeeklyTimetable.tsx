import { Link } from 'react-router-dom';
import { formatInTimeZone } from 'date-fns-tz';
import { IST_TZ, resolveIstScheduleWindow } from '../lib/classWindow';
import { TimeChip } from './TimeChip';
import { JoinClassButton } from './JoinClassButton';

export interface TimetableBatch {
  id: string;
  name: string;
  courseTitle: string;
  trainerName?: string;
  classLink: string | null;
  status: string;
  schedules?: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
  joinWindow?: {
    joinEnabled: boolean;
    startsAtUtc?: string;
    endsAtUtc?: string;
  };
}

const WEEK_DAYS = [
  { dow: 1, label: 'Mon' },
  { dow: 2, label: 'Tue' },
  { dow: 3, label: 'Wed' },
  { dow: 4, label: 'Thu' },
  { dow: 5, label: 'Fri' },
  { dow: 6, label: 'Sat' },
  { dow: 0, label: 'Sun' },
];

function getIstDateForDow(targetDow: number, now = new Date()): string {
  const isoDay = Number(formatInTimeZone(now, IST_TZ, 'i'));
  const currentDow = isoDay === 7 ? 0 : isoDay;
  const currentMonIndex = currentDow === 0 ? 6 : currentDow - 1;
  const targetMonIndex = targetDow === 0 ? 6 : targetDow - 1;
  const todayStr = formatInTimeZone(now, IST_TZ, 'yyyy-MM-dd');
  const [y, m, d] = todayStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + (targetMonIndex - currentMonIndex)));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function WeeklyTimetable({ batches }: { batches: TimetableBatch[] }) {
  const isoDay = Number(formatInTimeZone(new Date(), IST_TZ, 'i'));
  const todayDow = isoDay === 7 ? 0 : isoDay;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
      {WEEK_DAYS.map((day) => {
        const isToday = day.dow === todayDow;
        const dayIstStr = getIstDateForDow(day.dow);
        const entries = batches.flatMap((b) =>
          (b.schedules || [])
            .filter((s) => s.dayOfWeek === day.dow)
            .map((s) => ({ batch: b, schedule: s })),
        );

        return (
          <div
            key={day.dow}
            className={`academy-card p-3.5 flex flex-col gap-3 min-h-[170px] ${
              isToday ? 'border-academy-primary/60' : ''
            }`}
          >
            <div className="flex items-center justify-between border-b border-academy-border/60 pb-2">
              <span className="text-xs font-bold text-academy-text">
                {day.label}
                {isToday && (
                  <span className="ml-1.5 text-[10px] font-semibold text-academy-accent">
                    Today
                  </span>
                )}
              </span>
              <span className="text-[11px] text-academy-muted">{entries.length}</span>
            </div>

            {entries.length === 0 ? (
              <p className="text-[11px] text-academy-muted/70 my-auto text-center py-4">
                No classes
              </p>
            ) : (
              <div className="space-y-2.5">
                {entries.map(({ batch, schedule }) => {
                  const resolved = resolveIstScheduleWindow(
                    schedule.startTime,
                    schedule.endTime,
                    new Date(),
                    isToday ? undefined : dayIstStr,
                  );

                  return (
                    <div
                      key={`${batch.id}-${day.dow}`}
                      className="rounded-xl bg-academy-bg/90 border border-academy-border p-2.5 space-y-2.5"
                    >
                      <div className="space-y-1">
                        <Link
                          to={`/batches/${batch.id}`}
                          className="text-xs font-semibold text-academy-text hover:text-academy-accent line-clamp-2 block"
                        >
                          {batch.name}
                        </Link>
                        {batch.trainerName && (
                          <p className="text-[11px] text-academy-muted truncate">
                            {batch.trainerName}
                          </p>
                        )}
                        <TimeChip
                          compact
                          startTime={schedule.startTime}
                          endTime={schedule.endTime}
                          startsAtUtc={resolved.startsAtUtc}
                          endsAtUtc={resolved.endsAtUtc}
                        />
                      </div>

                      <JoinClassButton
                        batchId={batch.id}
                        classLink={batch.classLink}
                        startsAtUtc={resolved.startsAtUtc}
                        endsAtUtc={resolved.endsAtUtc}
                        startTime={schedule.startTime}
                        endTime={schedule.endTime}
                        fullWidthMobile
                        className="!min-w-0 w-full !px-3"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

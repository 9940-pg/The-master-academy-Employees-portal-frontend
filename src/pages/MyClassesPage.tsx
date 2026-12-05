import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, CalendarPlus, GraduationCap, LayoutGrid, Pencil } from 'lucide-react';
import { apiFetch, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCancellationSummary } from '../lib/time';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { Button } from '../components/Button';
import { WeeklyTimetable } from '../components/WeeklyTimetable';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { Card } from '../components/Card';
import { TimeChip } from '../components/TimeChip';
import { JoinClassButton } from '../components/JoinClassButton';

interface MyBatchItem {
  id: string;
  name: string;
  courseTitle: string;
  courseShortName?: string;
  trackName?: string;
  trainerName?: string;
  trainerLabel?: string;
  trainerPhotoUrl?: string | null;
  provider: 'ZOOM' | 'INTERNAL';
  classLink: string | null;
  studentsCount: number;
  scheduleLabel: string;
  nextTopic: string;
  status: string;
  schedules?: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
  joinWindow: {
    joinEnabled: boolean;
    startsAtUtc?: string;
    endsAtUtc?: string;
  };
  progress: { covered: number; total: number; percent: number };
}

interface ScheduledClassItem {
  id: string;
  batchId: string;
  batchName: string;
  courseTitle: string;
  trackName: string;
  trainerLabel: string;
  dateIst: string;
  timeRangeIst: string;
  status: string;
  cancelReason: string | null;
  cancelledAt?: string | null;
  cancelledAtIst?: string | null;
  cancelledByLabel?: string | null;
  topicTitle: string;
  classLink: string | null;
  startAt: string;
  endAt: string;
}

interface SessionItem {
  id: string;
  batchId: string;
  batchName: string;
  topicTitle: string;
  dateIst: string;
  studentsPresent: number;
  status: string;
  canEdit?: boolean;
}

export function MyClassesPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';
  const isTrainer = user?.role === 'TRAINER' || user?.role === 'MAIN_TRAINER';
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<'cards' | 'timetable'>('cards');

  const { data: batchesData, isLoading, isError, refetch } = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiFetch<{ batches: MyBatchItem[] }>('/batches'),
    refetchInterval: 30000,
  });

  const { data: scheduleData } = useQuery({
    queryKey: ['my-schedule-upcoming'],
    queryFn: () => apiFetch<{ classes: ScheduledClassItem[] }>('/schedule'),
  });

  const { data: sessionsData } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => apiFetch<{ sessions: SessionItem[] }>('/sessions'),
    enabled: !isStudent,
  });

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load your classes." onRetry={() => refetch()} />;

  const batches = batchesData?.batches ?? [];
  const sessions = sessionsData?.sessions ?? [];
  const upcomingClasses = (scheduleData?.classes ?? []).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            My Classes
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            All times displayed in IST (Asia/Kolkata). Join Class activates 10 minutes before start.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-full bg-academy-sidebar border border-academy-border p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${
                viewMode === 'cards' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Batches</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timetable')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${
                viewMode === 'timetable' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Timetable</span>
            </button>
          </div>

          {isTrainer && (
            <Button type="button" onClick={() => navigate('/add-session')}>
              Add Session
            </Button>
          )}
        </div>
      </div>

      {upcomingClasses.length > 0 && (
        <div className="academy-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-academy-text">Upcoming Scheduled Classes (IST)</h2>
            <Link to="/schedule" className="text-xs text-academy-accent hover:underline">
              View calendar
            </Link>
          </div>
          <div className="divide-y divide-academy-border/40">
            {upcomingClasses.map((sc) => {
              const isCancelled = sc.status === 'CANCELLED';
              const sPill = statusToPill(sc.status);
              return (
                <div
                  key={sc.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold text-academy-text ${
                          isCancelled ? 'line-through text-academy-muted' : ''
                        }`}
                      >
                        {sc.dateIst} · {sc.timeRangeIst}
                      </span>
                      <StatusPill label={sPill.label} variant={sPill.variant} />
                    </div>
                    <p className="text-academy-muted truncate mt-0.5">
                      {sc.batchName} · {sc.trainerLabel}
                    </p>
                    {isCancelled && (sc.cancelReason || sc.cancelledByLabel || sc.cancelledAt) && (
                      <p className="text-[11px] text-red-300 mt-0.5">
                        {formatCancellationSummary({
                          cancelReason: sc.cancelReason,
                          cancelledByLabel: sc.cancelledByLabel,
                          cancelledAt: sc.cancelledAt,
                          cancelledAtIst: sc.cancelledAtIst,
                          timeFormat: user?.settings?.timeFormat,
                        })}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={getApiUrl(`/schedule/${sc.id}/ics`)}
                      className="inline-flex items-center gap-1 rounded-full border border-academy-border px-3 min-h-[44px] sm:min-h-0 sm:py-1 text-xs text-academy-muted hover:text-academy-accent"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      .ics
                    </a>
                    <JoinClassButton
                      batchId={sc.batchId}
                      classLink={sc.classLink}
                      startsAtUtc={sc.startAt}
                      endsAtUtc={sc.endAt}
                      status={sc.status}
                      canManageLink={!isStudent}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {batches.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-5 h-5" />}
          title="No classes assigned yet"
          description="Once an admin assigns you to an active batch, your classes and IST timetable will appear here."
        />
      ) : viewMode === 'timetable' ? (
        <WeeklyTimetable batches={batches} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {batches.map((b) => {
            const pill = statusToPill(b.status);
            const primarySched = b.schedules?.[0];
            return (
              <Card key={b.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-academy-accent mb-1">
                        {b.courseTitle}
                      </span>
                      <Link
                        to={`/batches/${b.id}`}
                        className="block text-lg font-bold text-academy-text hover:text-academy-accent transition-colors truncate"
                      >
                        {b.name}
                      </Link>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <TimeChip
                      compact
                      startTime={primarySched?.startTime || '17:30'}
                      endTime={primarySched?.endTime || '19:30'}
                      startsAtUtc={b.joinWindow?.startsAtUtc}
                      endsAtUtc={b.joinWindow?.endsAtUtc}
                    />
                    <span className="text-xs text-academy-muted">
                      {b.trainerLabel || b.trainerName || 'Trainer'} · {b.studentsCount} students
                    </span>
                  </div>

                  <div className="text-xs">
                    <span className="text-academy-muted block">Next topic</span>
                    <span className="text-academy-text font-medium">{b.nextTopic}</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs text-academy-muted mb-1.5">
                      <span>Curriculum progress</span>
                      <span>
                        {b.progress.covered}/{b.progress.total} ({b.progress.percent}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-academy-bg overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-academy-primary to-academy-primaryEnd"
                        style={{ width: `${b.progress.percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-academy-border/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Link
                      to={`/batches/${b.id}`}
                      className="text-xs font-semibold text-academy-accent hover:underline"
                    >
                      Batch details
                    </Link>
                    <a
                      href={getApiUrl(`/batches/${b.id}/ics`)}
                      className="inline-flex items-center gap-1 text-xs text-academy-muted hover:text-academy-accent"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      .ics
                    </a>
                  </div>
                  <JoinClassButton
                    batchId={b.id}
                    classLink={b.classLink}
                    startsAtUtc={b.joinWindow?.startsAtUtc}
                    endsAtUtc={b.joinWindow?.endsAtUtc}
                    startTime={primarySched?.startTime}
                    endTime={primarySched?.endTime}
                    canManageLink={!isStudent}
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Own Sessions History (Trainers only) */}
      {!isStudent && (
      <div className="academy-card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-academy-text">My recent sessions</h2>
          <span className="text-xs text-academy-muted">
            Editable within 48 hours before admin verification
          </span>
        </div>
        {sessions.length === 0 ? (
          <p className="text-xs text-academy-muted">You haven&apos;t submitted any sessions yet.</p>
        ) : (
          <>
          <div className="md:hidden space-y-2.5">
            {sessions.map((s) => {
              const pill = statusToPill(s.status);
              return (
                <div key={s.id} className="rounded-xl border border-academy-border/60 bg-academy-bg/60 p-3 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-academy-text truncate">{s.topicTitle}</p>
                      <p className="text-academy-muted truncate">{s.batchName} · {s.dateIst}</p>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-academy-border/40">
                    <span className="text-academy-muted">{s.studentsPresent} present</span>
                    {s.canEdit && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        withArrow={false}
                        onClick={() => navigate(`/sessions?edit=${s.id}`)}
                      >
                        <Pencil className="w-3 h-3 mr-1 inline" />
                        Edit
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                  <th className="py-3 pr-4 font-medium">Batch</th>
                  <th className="py-3 pr-4 font-medium">Topic</th>
                  <th className="py-3 pr-4 font-medium">Date</th>
                  <th className="py-3 pr-4 font-medium">Present</th>
                  <th className="py-3 pr-4 font-medium">Status</th>
                  <th className="py-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {sessions.map((s) => {
                  const pill = statusToPill(s.status);
                  return (
                    <tr key={s.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 pr-4 font-medium text-academy-text whitespace-nowrap">
                        {s.batchName}
                      </td>
                      <td className="py-3.5 pr-4 text-academy-text/90 whitespace-nowrap">
                        {s.topicTitle}
                      </td>
                      <td className="py-3.5 pr-4 text-academy-muted whitespace-nowrap">
                        {s.dateIst}
                      </td>
                      <td className="py-3.5 pr-4 text-academy-text whitespace-nowrap">
                        {s.studentsPresent}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <StatusPill label={pill.label} variant={pill.variant} />
                      </td>
                      <td className="py-3.5 text-right whitespace-nowrap">
                        {s.canEdit ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/sessions?edit=${s.id}`)}
                            className="inline-flex items-center gap-1 text-xs text-academy-accent hover:underline"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                        ) : (
                          <span className="text-xs text-academy-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      )}
    </div>
  );
}

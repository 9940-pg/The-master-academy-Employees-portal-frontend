import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, CalendarPlus, Copy, Users } from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCancellationSummary } from '../lib/time';
import { useToast } from '../context/ToastContext';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { UserAvatar } from '../components/UserAvatar';
import { ErrorState, PageSkeleton } from '../components/StateViews';
import { JoinClassButton } from '../components/JoinClassButton';
import { TimeChip } from '../components/TimeChip';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import {
  CancelClassModal,
  ConflictInfo,
  FreeSlot,
  RescheduleClassModal,
  ScheduleConflictModal,
} from '../components/ScheduleModals';

interface ScheduledClassRow {
  id: string;
  dateInput: string;
  dateIst: string;
  startTime: string;
  endTime: string;
  timeRangeIst: string;
  status: string;
  classLink?: string | null;
  cancelReason: string | null;
  cancelledAt?: string | null;
  cancelledAtIst?: string | null;
  cancelledByLabel: string | null;
  topicTitle: string;
}

interface BatchDetailData {
  id: string;
  name: string;
  status: string;
  provider: 'ZOOM' | 'INTERNAL';
  classLink: string | null;
  studentsCount: number;
  startDate: string;
  endDate: string | null;
  course: { id: string; title: string; shortName: string; trackName?: string };
  trainer: {
    id: string;
    name: string;
    label?: string;
    email?: string;
    role: string;
    photoUrl: string | null;
  } | null;
  schedules: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
  scheduledClasses?: ScheduledClassRow[];
  joinWindow: {
    joinEnabled: boolean;
    startsAtUtc?: string;
    endsAtUtc?: string;
  };
  progress: { covered: number; total: number; percent: number };
  modules: Array<{
    id: string;
    title: string;
    topics: Array<{ id: string; title: string; durationMinutes: number; status: string }>;
  }>;
  sessions: Array<{
    id: string;
    trainerName: string;
    topicTitle: string;
    dateIst: string;
    studentsPresent: number;
    status: string;
  }>;
}

const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function BatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const canEditSchedule =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';

  const [cancelTarget, setCancelTarget] = useState<ScheduledClassRow | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ScheduledClassRow | null>(null);
  const [conflictData, setConflictData] = useState<{
    conflict: ConflictInfo;
    nearestFreeSlots: FreeSlot[];
  } | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['batch-detail', id],
    queryFn: () => apiFetch<{ batch: BatchDetailData }>(`/batches/${id}`),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ classId, reason }: { classId: string; reason: string }) =>
      apiFetch(`/schedule/${classId}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: ['batch-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      pushToast({ tag: 'Cancelled', title: 'Class cancelled', message: 'Trainer and students notified.', variant: 'success' });
    },
    onError: (err) => {
      pushToast({ tag: 'Error', title: 'Could not cancel class', message: err instanceof ApiError ? err.message : 'Try again', variant: 'error' });
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({
      classId,
      vals,
    }: {
      classId: string;
      vals: {
        date: string;
        startTime: string;
        endTime: string;
        reason: string;
        classLink?: string | null;
      };
    }) =>
      apiFetch(`/schedule/${classId}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify(vals),
      }),
    onSuccess: () => {
      setRescheduleTarget(null);
      queryClient.invalidateQueries({ queryKey: ['batch-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      pushToast({ tag: 'Rescheduled', title: 'Class moved', message: 'Notifications updated in IST.', variant: 'success' });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.details) {
        const details = err.details as { conflict?: ConflictInfo; nearestFreeSlots?: FreeSlot[] };
        if (details.conflict) {
          setRescheduleTarget(null);
          setConflictData({ conflict: details.conflict, nearestFreeSlots: details.nearestFreeSlots || [] });
          return;
        }
      }
      pushToast({ tag: 'Error', title: 'Could not reschedule', message: err instanceof ApiError ? err.message : 'Try again', variant: 'error' });
    },
  });

  if (isLoading) return <PageSkeleton cards={3} />;
  if (isError || !data?.batch) {
    return <ErrorState message="Could not load batch details." onRetry={() => refetch()} />;
  }

  const batch = data.batch;
  const pill = statusToPill(batch.status);
  const primarySchedule = batch.schedules[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs text-academy-muted hover:text-academy-accent"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
              {batch.name}
            </h1>
            <StatusPill label={pill.label} variant={pill.variant} />
          </div>
          <p className="text-xs text-academy-muted">
            {batch.course.title}
            {batch.course.trackName ? ` · ${batch.course.trackName}` : ''} · Started{' '}
            {batch.startDate}
            {batch.endDate ? ` · Ends ${batch.endDate}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={getApiUrl(`/batches/${batch.id}/ics`)}
            className="inline-flex items-center gap-1.5 rounded-full border border-academy-border bg-academy-bg px-3.5 h-10 text-xs font-semibold text-academy-text hover:border-academy-primary transition-colors"
          >
            <CalendarPlus className="w-4 h-4 text-academy-accent" />
            Add to calendar (.ics)
          </a>
          <JoinClassButton
            batchId={batch.id}
            classLink={batch.classLink}
            startsAtUtc={batch.joinWindow?.startsAtUtc}
            endsAtUtc={batch.joinWindow?.endsAtUtc}
            startTime={primarySchedule?.startTime}
            endTime={primarySchedule?.endTime}
            canManageLink={user?.role === 'ADMIN'}
          />
        </div>
      </div>

      {/* Top Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
        {/* Trainer Card */}
        <Card padding="md" className="space-y-3">
          <p className="text-xs font-medium text-academy-muted">Assigned Trainer</p>
          {batch.trainer ? (
            <div className="flex items-center gap-3">
              <UserAvatar
                name={batch.trainer.name}
                photoUrl={batch.trainer.photoUrl}
                size="md"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold text-academy-text truncate">
                  {batch.trainer.label || batch.trainer.name}
                </p>
                {batch.trainer.email && (
                  <p className="text-xs text-academy-muted truncate">{batch.trainer.email}</p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-academy-muted">Unassigned</p>
          )}
        </Card>

        {/* Schedule & Link Card */}
        <Card padding="md" className="space-y-2.5">
          <p className="text-xs font-medium text-academy-muted">Schedule &amp; Class Link</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-academy-text">
              {batch.schedules.map((s) => DOW_LABELS[s.dayOfWeek]).join(', ')}
            </span>
            <TimeChip
              compact
              startTime={primarySchedule?.startTime || '17:30'}
              endTime={primarySchedule?.endTime || '19:30'}
              startsAtUtc={batch.joinWindow?.startsAtUtc}
              endsAtUtc={batch.joinWindow?.endsAtUtc}
            />
          </div>
          {batch.classLink ? (
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(batch.classLink!);
                pushToast({
                  tag: 'Copied',
                  title: 'Class link copied',
                  message: batch.classLink!,
                  variant: 'success',
                });
              }}
              className="inline-flex items-center gap-2 rounded-full bg-academy-bg border border-academy-border px-3.5 py-1.5 text-xs text-academy-accent hover:border-academy-primary"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="truncate max-w-[200px]">
                {batch.classLink.replace(/^https?:\/\//, '')}
              </span>
            </button>
          ) : (
            <p className="text-xs text-academy-muted">No link set</p>
          )}
        </Card>

        {/* Students & Progress Card */}
        <Card padding="md" className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-academy-muted">Students &amp; Progress</span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-academy-text">
              <Users className="w-3.5 h-3.5 text-academy-accent" />
              {batch.studentsCount} enrolled
            </span>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs text-academy-muted mb-1.5">
              <span>Curriculum</span>
              <span>
                {batch.progress.covered}/{batch.progress.total} ({batch.progress.percent}%)
              </span>
            </div>
            <div className="h-2 rounded-full bg-academy-bg overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-academy-primary to-academy-primaryEnd"
                style={{ width: `${batch.progress.percent}%` }}
              />
            </div>
          </div>
        </Card>
      </div>

      {/* Upcoming Scheduled Classes */}
      {batch.scheduledClasses && batch.scheduledClasses.length > 0 && (
        <div className="academy-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-academy-text flex items-center gap-2">
              <Calendar className="w-4 h-4 text-academy-accent" />
              <span>Upcoming Classes (IST)</span>
            </h2>
            <Link to="/schedule" className="text-xs text-academy-accent hover:underline">
              Full calendar
            </Link>
          </div>
          <div className="divide-y divide-academy-border/40">
            {batch.scheduledClasses.map((sc) => {
              const isCancelled = sc.status === 'CANCELLED';
              const sPill = statusToPill(sc.status);
              return (
                <div
                  key={sc.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold text-academy-text ${
                          isCancelled ? 'line-through text-academy-muted' : ''
                        }`}
                      >
                        {sc.dateIst} · {sc.timeRangeIst}
                      </span>
                      <StatusPill label={sPill.label} variant={sPill.variant} />
                    </div>
                    <p className="text-xs text-academy-muted">Topic: {sc.topicTitle}</p>
                    {isCancelled && (sc.cancelReason || sc.cancelledByLabel || sc.cancelledAt) && (
                      <p className="text-xs text-red-300 mt-0.5">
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
                      className="inline-flex items-center gap-1 rounded-full border border-academy-border px-3 py-1 text-xs text-academy-muted hover:text-academy-accent hover:border-academy-primary"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" />
                      .ics
                    </a>
                    {canEditSchedule && !isCancelled && sc.status !== 'COMPLETED' && (
                      <>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          withArrow={false}
                          onClick={() => setRescheduleTarget(sc)}
                        >
                          Reschedule
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          withArrow={false}
                          onClick={() => setCancelTarget(sc)}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom 2-Column Grid: Sessions + Curriculum Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 academy-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-academy-text">Sessions ({batch.sessions.length})</h2>
            <Link to="/sessions" className="text-xs text-academy-accent hover:underline">
              Open Sessions
            </Link>
          </div>
          {batch.sessions.length === 0 ? (
            <p className="text-xs text-academy-muted py-4">No sessions logged for this batch yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                    <th className="py-2.5 pr-3 font-medium">Date</th>
                    <th className="py-2.5 pr-3 font-medium">Topic</th>
                    <th className="py-2.5 pr-3 font-medium">Present</th>
                    <th className="py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-academy-border/40 text-xs sm:text-sm">
                  {batch.sessions.map((s) => {
                    const sPill = statusToPill(s.status);
                    return (
                      <tr key={s.id}>
                        <td className="py-3 pr-3 text-academy-muted whitespace-nowrap">
                          {s.dateIst}
                        </td>
                        <td className="py-3 pr-3 text-academy-text">{s.topicTitle}</td>
                        <td className="py-3 pr-3 text-academy-text">{s.studentsPresent}</td>
                        <td className="py-3 whitespace-nowrap">
                          <StatusPill label={sPill.label} variant={sPill.variant} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 academy-card p-6 space-y-4">
          <h2 className="text-base font-bold text-academy-text">Curriculum status</h2>
          <div className="space-y-4">
            {batch.modules.map((mod) => (
              <div key={mod.id} className="space-y-2">
                <p className="text-xs font-bold text-academy-accent">{mod.title}</p>
                <div className="space-y-1.5">
                  {mod.topics.map((t) => {
                    const tPill = statusToPill(t.status);
                    return (
                      <div key={t.id} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-academy-text truncate">{t.title}</span>
                        <StatusPill label={tPill.label} variant={tPill.variant} />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <CancelClassModal
        open={Boolean(cancelTarget)}
        classLabel={cancelTarget ? `${batch.name} · ${cancelTarget.dateIst} (${cancelTarget.timeRangeIst})` : ''}
        submitting={cancelMutation.isPending}
        onClose={() => setCancelTarget(null)}
        onConfirm={(reason) => {
          if (cancelTarget) cancelMutation.mutate({ classId: cancelTarget.id, reason });
        }}
      />

      {rescheduleTarget && (
        <RescheduleClassModal
          key={rescheduleTarget.id}
          open={Boolean(rescheduleTarget)}
          classLabel={`${batch.name} · Currently ${rescheduleTarget.dateIst} ${rescheduleTarget.timeRangeIst}`}
          initialDate={rescheduleTarget.dateInput}
          initialStartTime={rescheduleTarget.startTime}
          initialEndTime={rescheduleTarget.endTime}
          initialClassLink={rescheduleTarget.classLink}
          submitting={rescheduleMutation.isPending}
          onClose={() => setRescheduleTarget(null)}
          onSubmit={(vals) =>
            rescheduleMutation.mutate({ classId: rescheduleTarget.id, vals })
          }
        />
      )}

      <ScheduleConflictModal
        open={Boolean(conflictData)}
        conflict={conflictData?.conflict || null}
        nearestFreeSlots={conflictData?.nearestFreeSlots || []}
        onClose={() => setConflictData(null)}
        onPickSlot={() => {
          setConflictData(null);
          navigate('/schedule');
        }}
      />
    </div>
  );
}


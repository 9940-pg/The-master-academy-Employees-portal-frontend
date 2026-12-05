import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Ban,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DateTimeInput } from '../components/DateTimeInput';
import { HighlightText } from '../components/HighlightText';
import { JoinClassButton } from '../components/JoinClassButton';
import { Select } from '../components/Select';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { TimeChip } from '../components/TimeChip';
import { UserAvatar } from '../components/UserAvatar';
import { Modal } from '../components/Modal';
import {
  CancelClassModal,
  ConflictInfo,
  FreeSlot,
  RescheduleClassModal,
  ScheduleConflictModal,
} from '../components/ScheduleModals';
import { formatCancellationSummary, getTodayIstDateInput } from '../lib/time';

interface ScheduledClassItem {
  id: string;
  batchId: string;
  batchName: string;
  courseTitle: string;
  courseShortName: string;
  trackId: string;
  trackName: string;
  trainerId: string | null;
  trainerName: string;
  trainerLabel: string;
  trainerPhotoUrl: string | null;
  classLink: string | null;
  topicTitle: string;
  dateInput: string;
  dateIst: string;
  startTime: string;
  endTime: string;
  timeRangeIst: string;
  startAt: string;
  endAt: string;
  status: string;
  cancelReason: string | null;
  cancelledAt?: string | null;
  cancelledAtIst?: string | null;
  cancelledByLabel: string | null;
  matchedTerms?: string[];
}

export function SchedulePage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';
  const showTrackFilter = user?.role === 'ADMIN' || user?.role === 'EMPLOYEE';

  const [trackId, setTrackId] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<'list' | 'month' | 'week' | 'day'>('list');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);
  const [calDate, setCalDate] = useState(getTodayIstDateInput());
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [newBatchId, setNewBatchId] = useState('');
  const [newDate, setNewDate] = useState(getTodayIstDateInput());
  const [newStartTime, setNewStartTime] = useState('15:00');
  const [newEndTime, setNewEndTime] = useState('17:00');
  const [newClassLink, setNewClassLink] = useState('');

  const [liveConflict, setLiveConflict] = useState<{
    available: boolean;
    conflict: ConflictInfo | null;
    nearestFreeSlots: FreeSlot[];
  } | null>(null);

  const [conflictModal, setConflictModal] = useState<{
    open: boolean;
    conflict: ConflictInfo | null;
    slots: FreeSlot[];
    applyTarget: 'create' | 'reschedule';
  }>({ open: false, conflict: null, slots: [], applyTarget: 'create' });

  const [cancelTarget, setCancelTarget] = useState<ScheduledClassItem | null>(null);
  const [reschedTarget, setReschedTarget] = useState<ScheduledClassItem | null>(null);

  const { data: tracksData } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => apiFetch<{ tracks: Array<{ id: string; name: string }> }>('/tracks'),
  });

  const { data: batchesData } = useQuery({
    queryKey: ['batches', trackId],
    queryFn: () =>
      apiFetch<{
        batches: Array<{
          id: string;
          name: string;
          courseShortName: string;
          classLink?: string | null;
        }>;
      }>(`/batches${trackId !== 'all' ? `?trackId=${trackId}` : ''}`),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['schedule', trackId, batchFilter, debouncedSearch, statusFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (trackId !== 'all') qs.set('trackId', trackId);
      if (batchFilter !== 'all') qs.set('batchId', batchFilter);
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      return apiFetch<{ classes: ScheduledClassItem[] }>(`/schedule?${qs.toString()}`);
    },
  });

  useEffect(() => {
    if (!newBatchId && batchesData?.batches?.[0]?.id) {
      setNewBatchId(batchesData.batches[0].id);
    }
  }, [batchesData, newBatchId]);

  useEffect(() => {
    if (!createOpen || !newDate || !newStartTime || !newEndTime) {
      setLiveConflict(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({
          date: newDate,
          startTime: newStartTime,
          endTime: newEndTime,
          ...(newBatchId ? { batchId: newBatchId } : {}),
          ...(newClassLink.trim() ? { classLink: newClassLink.trim() } : {}),
        });
        const res = await apiFetch<{
          available: boolean;
          conflict: ConflictInfo | null;
          nearestFreeSlots: FreeSlot[];
        }>(`/schedule/check?${qs.toString()}`);
        setLiveConflict(res);
      } catch {
        setLiveConflict(null);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [createOpen, newDate, newStartTime, newEndTime, newBatchId, newClassLink]);

  const scheduleMutation = useMutation({
    mutationFn: () =>
      apiFetch('/schedule', {
        method: 'POST',
        body: JSON.stringify({
          batchId: newBatchId,
          date: newDate,
          startTime: newStartTime,
          endTime: newEndTime,
          ...(newClassLink.trim() ? { classLink: newClassLink.trim() } : {}),
        }),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setNewClassLink('');
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      pushToast({
        tag: 'Schedule',
        title: 'Class scheduled',
        message: `${newDate} · ${newStartTime}–${newEndTime} IST`,
        variant: 'success',
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.details) {
        const det = err.details as { conflict?: ConflictInfo; nearestFreeSlots?: FreeSlot[] };
        setConflictModal({
          open: true,
          conflict: det.conflict || null,
          slots: det.nearestFreeSlots || [],
          applyTarget: 'create',
        });
        return;
      }
      pushToast({
        tag: 'Error',
        title: 'Failed to schedule class',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/schedule/${id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({
        tag: 'Cancelled',
        title: 'Class cancelled',
        message: 'The time slot is now free and students/trainers have been notified.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Could not cancel class',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({
      id,
      date,
      startTime,
      endTime,
      reason,
      classLink,
    }: {
      id: string;
      date: string;
      startTime: string;
      endTime: string;
      reason: string;
      classLink?: string | null;
    }) =>
      apiFetch(`/schedule/${id}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify({ date, startTime, endTime, reason, classLink }),
      }),
    onSuccess: () => {
      setReschedTarget(null);
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({
        tag: 'Rescheduled',
        title: 'Class time updated',
        message: 'Trainers and enrolled students have been notified.',
        variant: 'success',
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.details) {
        const det = err.details as { conflict?: ConflictInfo; nearestFreeSlots?: FreeSlot[] };
        setConflictModal({
          open: true,
          conflict: det.conflict || null,
          slots: det.nearestFreeSlots || [],
          applyTarget: 'reschedule',
        });
        return;
      }
      pushToast({
        tag: 'Error',
        title: 'Could not reschedule class',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  if (isLoading) return <PageSkeleton cards={3} />;
  if (isError) return <ErrorState message="Failed to load schedule." onRetry={() => refetch()} />;

  const classes = data?.classes ?? [];

  const trackColorClass = (trackName: string) => {
    const low = trackName.toLowerCase();
    if (low.includes('python') || low.includes('ai')) {
      return 'border-purple-400/40 bg-purple-500/15 text-purple-200';
    }
    if (low.includes('java')) {
      return 'border-sky-400/40 bg-sky-500/15 text-sky-200';
    }
    if (low.includes('cyber')) {
      return 'border-amber-400/40 bg-amber-500/15 text-amber-200';
    }
    return 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200';
  };

  const shiftCalDate = (deltaDays: number) => {
    const [y, m, d] = calDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
    setCalDate(dt.toISOString().slice(0, 10));
  };

  const calendarDays = (() => {
    const [y, m, d] = calDate.split('-').map(Number);
    const anchor = new Date(Date.UTC(y, m - 1, d));
    if (viewMode === 'day') {
      return [anchor];
    }
    if (viewMode === 'week') {
      const dow = anchor.getUTCDay(); // 0=Sun
      const start = new Date(Date.UTC(y, m - 1, d - dow));
      return Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * 86400000));
    }
    // Month grid (always 35 or 42 cells starting Sunday)
    const first = new Date(Date.UTC(y, m - 1, 1));
    const startOffset = first.getUTCDay();
    const gridStart = new Date(Date.UTC(y, m - 1, 1 - startOffset));
    return Array.from({ length: 35 }, (_, i) => new Date(gridStart.getTime() + i * 86400000));
  })();

  const handleDropToDate = (targetDateInput: string) => {
    if (!canManage || !draggedId) return;
    const sc = classes.find((c) => c.id === draggedId);
    setDraggedId(null);
    if (!sc || sc.status === 'CANCELLED' || sc.dateInput === targetDateInput) return;
    rescheduleMutation.mutate({
      id: sc.id,
      date: targetDateInput,
      startTime: sc.startTime,
      endTime: sc.endTime,
      reason: 'Calendar drag reschedule',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            Class Schedule
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            All timings in IST (Asia/Kolkata). Overlapping slots are prevented automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full bg-academy-sidebar border border-academy-border p-1 text-xs">
            {(
              [
                ['list', 'List'],
                ['month', 'Month'],
                ['week', 'Week'],
                ['day', 'Day'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`inline-flex items-center gap-1 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${viewMode === mode ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
                  }`}
              >
                {mode === 'list' ? <List className="w-3 h-3" /> : <CalendarDays className="w-3 h-3" />}
                <span>{label}</span>
              </button>
            ))}
          </div>

          {canManage && (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="w-4 h-4 mr-1 inline" />
              Schedule Class
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-academy-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search class topic, batch, course, or trainer..."
            aria-label="Search schedule"
            className="w-full academy-input min-h-[44px] pl-10 pr-9 text-sm"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-academy-muted hover:text-academy-text p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {showTrackFilter && (
          <div className="w-full sm:w-52">
            <Select
              ariaLabel="Filter by track"
              value={trackId}
              onValueChange={(v) => {
                setTrackId(v);
                setBatchFilter('all');
              }}
              options={[
                { value: 'all', label: 'All tracks' },
                ...(tracksData?.tracks || []).map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </div>
        )}

        <div className="w-full sm:w-60">
          <Select
            ariaLabel="Filter by batch"
            value={batchFilter}
            onValueChange={setBatchFilter}
            options={[
              { value: 'all', label: 'All batches' },
              ...(batchesData?.batches || []).map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
        </div>

        <div className="w-full sm:w-44">
          <Select
            ariaLabel="Filter by class status"
            value={statusFilter}
            onValueChange={setStatusFilter}
            options={[
              { value: 'ALL', label: 'All statuses' },
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'LIVE', label: 'Live' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
          />
        </div>
      </div>

      {classes.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="w-5 h-5" />}
          title={debouncedSearch || statusFilter !== 'ALL' ? 'No matching results found' : 'No scheduled classes found'}
          description={
            debouncedSearch || statusFilter !== 'ALL'
              ? 'Try clearing your search or status filter.'
              : 'Schedule a class session in IST to view timings and send automatic reminders.'
          }
          actionLabel={
            debouncedSearch || statusFilter !== 'ALL'
              ? 'Clear filters'
              : canManage
                ? 'Schedule Class'
                : undefined
          }
          onAction={
            debouncedSearch || statusFilter !== 'ALL'
              ? () => {
                setSearchInput('');
                setDebouncedSearch('');
                setStatusFilter('ALL');
              }
              : canManage
                ? () => setCreateOpen(true)
                : undefined
          }
        />
      ) : viewMode !== 'list' ? (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftCalDate(viewMode === 'month' ? -30 : viewMode === 'week' ? -7 : -1)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-2 rounded-xl border border-academy-border text-academy-muted hover:text-academy-text"
                aria-label="Previous period"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCalDate(getTodayIstDateInput())}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-xl border border-academy-border text-xs font-semibold text-academy-text hover:border-academy-primary"
              >
                Today (IST)
              </button>
              <button
                type="button"
                onClick={() => shiftCalDate(viewMode === 'month' ? 30 : viewMode === 'week' ? 7 : 1)}
                className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-2 rounded-xl border border-academy-border text-academy-muted hover:text-academy-text"
                aria-label="Next period"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-academy-text ml-2">{calDate}</span>
            </div>
            {canManage && (
              <span className="text-xs text-academy-muted">
                Drag a class card onto another date to reschedule (overlap-checked)
              </span>
            )}
          </div>

          {viewMode === 'month' && (
            <div className="md:hidden space-y-2.5">
              {calendarDays
                .map((dt) => {
                  const iso = dt.toISOString().slice(0, 10);
                  return {
                    dt,
                    iso,
                    isToday: iso === getTodayIstDateInput(),
                    dayClasses: classes.filter((c) => c.dateInput === iso),
                  };
                })
                .filter((d) => d.dayClasses.length > 0 || d.isToday)
                .map(({ dt, iso, isToday, dayClasses }) => (
                  <div
                    key={iso}
                    className={`rounded-2xl border p-3 space-y-2 ${isToday
                      ? 'border-academy-primary/70 bg-academy-primary/[0.06]'
                      : 'border-academy-border/70 bg-academy-bg/70'
                      }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className={isToday ? 'text-academy-accent' : 'text-academy-text'}>
                        {dt.toLocaleDateString('en-IN', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                          timeZone: 'UTC',
                        })}
                        {isToday ? ' · Today' : ''}
                      </span>
                      <span className="text-academy-muted">{dayClasses.length} classes</span>
                    </div>
                    {dayClasses.length === 0 ? (
                      <p className="text-xs text-academy-muted">No classes scheduled today.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {dayClasses.map((sc) => {
                          const isCancelled = sc.status === 'CANCELLED';
                          return (
                            <button
                              key={sc.id}
                              type="button"
                              onClick={() => {
                                if (canManage && !isCancelled) setReschedTarget(sc);
                              }}
                              className={`w-full min-h-[44px] text-left rounded-xl border px-3 py-2 text-xs space-y-0.5 ${isCancelled
                                ? 'border-red-500/35 bg-red-500/10 text-red-300 line-through'
                                : trackColorClass(sc.trackName)
                                }`}
                            >
                              <p className="font-bold truncate">{sc.batchName}</p>
                              <p className="opacity-85 truncate">
                                {sc.timeRangeIst} · {sc.trackName}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}

          <div
            className={`gap-2.5 ${viewMode === 'month'
              ? 'hidden md:grid md:grid-cols-2 lg:grid-cols-7'
              : viewMode === 'day'
                ? 'grid grid-cols-1'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7'
              }`}
          >
            {calendarDays.map((dt) => {
              const iso = dt.toISOString().slice(0, 10);
              const dayClasses = classes.filter((c) => c.dateInput === iso);
              const isToday = iso === getTodayIstDateInput();
              return (
                <div
                  key={iso}
                  onDragOver={(e) => {
                    if (canManage) e.preventDefault();
                  }}
                  onDrop={() => handleDropToDate(iso)}
                  className={`rounded-2xl border p-2.5 min-h-[116px] space-y-2 transition-colors ${isToday
                    ? 'border-academy-primary/70 bg-academy-primary/[0.06]'
                    : 'border-academy-border/70 bg-academy-bg/70'
                    }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className={isToday ? 'text-academy-accent' : 'text-academy-muted'}>
                      {dt.toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        timeZone: 'UTC',
                      })}
                    </span>
                    {dayClasses.length > 0 && (
                      <span className="text-[10px] text-academy-muted">{dayClasses.length}</span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {dayClasses.map((sc) => {
                      const isCancelled = sc.status === 'CANCELLED';
                      return (
                        <div
                          key={sc.id}
                          draggable={canManage && !isCancelled}
                          onDragStart={() => setDraggedId(sc.id)}
                          onClick={() => {
                            if (canManage && !isCancelled) setReschedTarget(sc);
                          }}
                          className={`rounded-xl border px-2.5 py-2 text-[11px] space-y-0.5 ${canManage && !isCancelled ? 'cursor-grab active:cursor-grabbing' : ''
                            } ${isCancelled
                              ? 'border-red-500/35 bg-red-500/10 text-red-300 line-through'
                              : trackColorClass(sc.trackName)
                            }`}
                        >
                          <p className="font-bold truncate">{sc.batchName}</p>
                          <p className="opacity-85 truncate">{sc.timeRangeIst}</p>
                          <p className="opacity-75 truncate">{sc.trackName}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <div className="space-y-3.5">
          {classes.map((sc) => {
            const isCancelled = sc.status === 'CANCELLED';
            const pill = statusToPill(sc.status);
            return (
              <Card
                key={sc.id}
                className={`flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 ${isCancelled ? 'opacity-80 border-red-500/25' : ''
                  }`}
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <TimeChip
                      compact
                      startsAtUtc={sc.startAt}
                      endsAtUtc={sc.endAt}
                      label={`${sc.dateIst} · ${sc.timeRangeIst}`}
                    />
                    <StatusPill label={pill.label} variant={pill.variant} />
                    <StatusPill label={sc.trackName} variant="purple" />
                  </div>

                  <h3
                    className={`text-base font-bold text-academy-text ${isCancelled ? 'line-through text-academy-muted' : ''
                      }`}
                  >
                    <HighlightText
                      text={`${sc.courseTitle} — ${sc.batchName}`}
                      query={debouncedSearch}
                      terms={sc.matchedTerms}
                    />
                  </h3>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-academy-muted">
                    <span className="inline-flex items-center gap-2">
                      <UserAvatar name={sc.trainerName} photoUrl={sc.trainerPhotoUrl} size="sm" />
                      <span className="text-academy-text/90 font-medium">
                        <HighlightText
                          text={sc.trainerLabel}
                          query={debouncedSearch}
                          terms={sc.matchedTerms}
                        />
                      </span>
                    </span>
                    <span>
                      · Topic:{' '}
                      <HighlightText
                        text={sc.topicTitle}
                        query={debouncedSearch}
                        terms={sc.matchedTerms}
                      />
                    </span>
                  </div>

                  {isCancelled && (sc.cancelReason || sc.cancelledByLabel || sc.cancelledAt) && (
                    <p className="text-xs text-red-300">
                      {formatCancellationSummary({
                        cancelReason: sc.cancelReason,
                        cancelledByLabel: sc.cancelledByLabel,
                        cancelledAt: sc.cancelledAt,
                        cancelledAtIst: sc.cancelledAtIst,
                        timeFormat: user?.settings?.timeFormat,
                        prefix: 'Reason',
                      })}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <a
                    href={getApiUrl(`/api/schedule/${sc.id}/ics`)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-full border border-academy-border text-xs font-semibold text-academy-muted hover:text-academy-text hover:border-academy-primary transition-colors"
                    title="Download calendar (.ics)"
                  >
                    <CalendarPlus className="w-3.5 h-3.5 text-[#c4b5fd]" />
                    <span>.ics</span>
                  </a>

                  {canManage && !isCancelled && (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        withArrow={false}
                        onClick={() => setReschedTarget(sc)}
                      >
                        <RefreshCw className="w-3.5 h-3.5 mr-1 inline" />
                        Reschedule
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        withArrow={false}
                        onClick={() => setCancelTarget(sc)}
                      >
                        <Ban className="w-3.5 h-3.5 mr-1 inline" />
                        Cancel
                      </Button>
                    </>
                  )}

                  {user?.role !== 'STUDENT' && (
                    <JoinClassButton
                      batchId={sc.batchId}
                      classLink={sc.classLink}
                      startsAtUtc={sc.startAt}
                      endsAtUtc={sc.endAt}
                      startTime={sc.startTime}
                      endTime={sc.endTime}
                      classStatus={sc.status}
                    />
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Schedule New Class Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule a class"
        size="md"
        onSubmit={(e) => {
          e.preventDefault();
          scheduleMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setCreateOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={scheduleMutation.isPending}
              className="w-full sm:w-auto"
            >
              {scheduleMutation.isPending ? 'Scheduling...' : 'Save class'}
            </Button>
          </>
        }
      >
        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">Batch</label>
          <Select
            ariaLabel="Select batch"
            value={newBatchId}
            onValueChange={setNewBatchId}
            options={(batchesData?.batches || []).map((b) => ({
              value: b.id,
              label: b.name,
            }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Date</label>
            <DateTimeInput
              kind="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              required
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Start (IST)
            </label>
            <DateTimeInput
              kind="time"
              value={newStartTime}
              onChange={(e) => setNewStartTime(e.target.value)}
              required
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              End (IST)
            </label>
            <DateTimeInput
              kind="time"
              value={newEndTime}
              onChange={(e) => setNewEndTime(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Class / Meeting Link (optional)
          </label>
          <input
            type="url"
            value={newClassLink}
            onChange={(e) => setNewClassLink(e.target.value)}
            placeholder={
              batchesData?.batches.find((b) => b.id === newBatchId)?.classLink ||
              'https://zoom.us/j/... (leave blank to use batch default link)'
            }
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
          {batchesData?.batches.find((b) => b.id === newBatchId)?.classLink && (
            <p className="text-[11px] text-academy-muted mt-1 truncate">
              Batch default: {batchesData?.batches.find((b) => b.id === newBatchId)?.classLink}
            </p>
          )}
        </div>

        {liveConflict && !liveConflict.available && liveConflict.conflict && (
          <div className="rounded-xl bg-academy-pill-amberBg/70 border border-amber-400/30 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Slot held by {liveConflict.conflict.batchName} ({liveConflict.conflict.timeRangeIst})
              </span>
            </div>
            {liveConflict.nearestFreeSlots.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {liveConflict.nearestFreeSlots.map((slot) => (
                  <button
                    key={`${slot.dateInput}-${slot.startTime}`}
                    type="button"
                    onClick={() => {
                      setNewDate(slot.dateInput);
                      setNewStartTime(slot.startTime);
                      setNewEndTime(slot.endTime);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-academy-bg border border-academy-border px-2.5 min-h-[44px] sm:min-h-0 sm:py-1 text-xs font-medium text-academy-accent hover:border-academy-primary"
                  >
                    <Clock className="w-3 h-3" />
                    <span>{slot.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      <ScheduleConflictModal
        open={conflictModal.open}
        conflict={conflictModal.conflict}
        nearestFreeSlots={conflictModal.slots}
        onPickSlot={(slot) => {
          if (conflictModal.applyTarget === 'create') {
            setNewDate(slot.dateInput);
            setNewStartTime(slot.startTime);
            setNewEndTime(slot.endTime);
          } else if (reschedTarget) {
            setReschedTarget({
              ...reschedTarget,
              dateInput: slot.dateInput,
              startTime: slot.startTime,
              endTime: slot.endTime,
            });
          }
        }}
        onClose={() => setConflictModal((m) => ({ ...m, open: false }))}
      />

      <CancelClassModal
        open={Boolean(cancelTarget)}
        classLabel={cancelTarget ? `${cancelTarget.batchName} (${cancelTarget.dateIst})` : ''}
        submitting={cancelMutation.isPending}
        onConfirm={(reason) => {
          if (cancelTarget) cancelMutation.mutate({ id: cancelTarget.id, reason });
        }}
        onClose={() => setCancelTarget(null)}
      />

      {reschedTarget && (
        <RescheduleClassModal
          key={`${reschedTarget.id}-${reschedTarget.dateInput}-${reschedTarget.startTime}`}
          open
          classLabel={`${reschedTarget.courseTitle} — ${reschedTarget.batchName}`}
          initialDate={reschedTarget.dateInput}
          initialStartTime={reschedTarget.startTime}
          initialEndTime={reschedTarget.endTime}
          initialClassLink={reschedTarget.classLink}
          submitting={rescheduleMutation.isPending}
          onSubmit={(vals) => rescheduleMutation.mutate({ id: reschedTarget.id, ...vals })}
          onClose={() => setReschedTarget(null)}
        />
      )}
    </div>
  );
}


import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Calendar,
  CalendarPlus,
  Layers,
  LayoutGrid,
  MoreVertical,
  Search,
  Table as TableIcon,
  X,
} from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getTodayIstDateInput } from '../lib/time';
import { Button } from '../components/Button';
import { HighlightText } from '../components/HighlightText';
import { WeeklyTimetable } from '../components/WeeklyTimetable';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { Select } from '../components/Select';
import { DateTimeInput } from '../components/DateTimeInput';
import { Card } from '../components/Card';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { UserAvatar } from '../components/UserAvatar';
import { Modal } from '../components/Modal';
import { TimeChip } from '../components/TimeChip';
import { JoinClassButton } from '../components/JoinClassButton';
import {
  ConflictInfo,
  FreeSlot,
  ScheduleConflictModal,
} from '../components/ScheduleModals';

interface BatchItem {
  id: string;
  name: string;
  courseId: string;
  courseTitle: string;
  trackName?: string;
  trainerId: string | null;
  trainerName: string;
  trainerLabel?: string;
  trainerPhotoUrl?: string | null;
  provider: 'ZOOM' | 'INTERNAL';
  classLink: string | null;
  studentsCount: number;
  scheduleLabel: string;
  status: 'ACTIVE' | 'UPCOMING' | 'COMPLETED' | 'INACTIVE';
  schedules?: Array<{ dayOfWeek: number; startTime: string; endTime: string }>;
  joinWindow?: { joinEnabled: boolean; startsAtUtc?: string; endsAtUtc?: string };
  matchedTerms?: string[];
}

export function BatchesPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const canManageBatches =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';
  const [conflictData, setConflictData] = useState<{
    conflict: ConflictInfo;
    nearestFreeSlots: FreeSlot[];
  } | null>(null);

  const [viewMode, setViewMode] = useState<'table' | 'cards' | 'timetable'>('table');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'studentsCount'>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const pageSize = 8;

  const [name, setName] = useState('');
  const [courseId, setCourseId] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [provider, setProvider] = useState<'ZOOM' | 'INTERNAL'>('ZOOM');
  const [classLink, setClassLink] = useState('');
  const [studentsCount, setStudentsCount] = useState('45');
  const [startDate, setStartDate] = useState(getTodayIstDateInput());
  const [startTime, setStartTime] = useState('17:30');
  const [endTime, setEndTime] = useState('19:30');
  const [status, setStatus] = useState<'ACTIVE' | 'UPCOMING'>('ACTIVE');

  const { data: batchesData, isLoading, isError, refetch } = useQuery({
    queryKey: ['batches', debouncedSearch, statusFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (statusFilter !== 'ALL') qs.set('status', statusFilter);
      return apiFetch<{ batches: BatchItem[] }>(`/batches${qs.toString() ? `?${qs.toString()}` : ''}`);
    },
  });

  const { data: coursesData } = useQuery({
    queryKey: ['courses'],
    queryFn: () => apiFetch<{ courses: Array<{ id: string; title: string }> }>('/courses'),
  });

  const { data: trainersData } = useQuery({
    queryKey: ['trainers'],
    queryFn: () =>
      apiFetch<{ employees: Array<{ id: string; name: string; roleLabel: string }> }>(
        '/employees?trainersOnly=true',
      ),
  });

  const createBatchMutation = useMutation({
    mutationFn: () =>
      apiFetch('/batches', {
        method: 'POST',
        body: JSON.stringify({
          name,
          courseId: courseId || coursesData?.courses[0]?.id,
          trainerId: trainerId || null,
          provider,
          classLink: classLink || null,
          studentsCount: Number(studentsCount || 0),
          startDate,
          startTime,
          endTime,
          status,
          daysOfWeek: [1, 2, 3, 4, 5, 6],
        }),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setName('');
      setClassLink('');
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast({
        tag: 'Batch created',
        title: 'New batch scheduled',
        message: 'Trainer and schedule saved in IST.',
        variant: 'success',
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.details) {
        const details = err.details as {
          conflict?: ConflictInfo;
          nearestFreeSlots?: FreeSlot[];
        };
        if (details.conflict) {
          setConflictData({
            conflict: details.conflict,
            nearestFreeSlots: details.nearestFreeSlots || [],
          });
          return;
        }
      }
      pushToast({
        tag: 'Error',
        title: 'Could not create batch',
        message: err instanceof ApiError ? err.message : 'Check fields and try again',
        variant: 'error',
      });
    },
  });

  const copyLink = async (link: string | null) => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      pushToast({
        tag: 'Copied',
        title: 'Class link copied',
        message: link,
        variant: 'success',
      });
    } catch {
      pushToast({
        tag: 'Copy',
        title: 'Copy manually',
        message: link,
      });
    }
  };

  const displayShortLink = (link: string | null) => {
    if (!link) return 'Not set';
    return link.replace(/^https?:\/\//, '');
  };

  const sorted = useMemo(() => {
    const list = [...(batchesData?.batches ?? [])];
    list.sort((a, b) => {
      const cmp =
        sortBy === 'studentsCount'
          ? a.studentsCount - b.studentsCount
          : a.name.localeCompare(b.name);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [batchesData, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: 'name' | 'studentsCount') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load batches." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Batches
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center rounded-full bg-academy-sidebar border border-academy-border p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${viewMode === 'table' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
                }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${viewMode === 'cards' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
                }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timetable')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${viewMode === 'timetable' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
                }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Timetable</span>
            </button>
          </div>

          {canManageBatches && (
            <Button
              type="button"
              onClick={() => {
                if (!courseId && coursesData?.courses[0]?.id) {
                  setCourseId(coursesData.courses[0].id);
                }
                setModalOpen(true);
              }}
            >
              Create Batch
            </Button>
          )}
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-0 max-w-md">
          <Search className="w-4 h-4 text-academy-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search batch, course, trainer, or ID..."
            aria-label="Search batches"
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

        <div className="w-full sm:w-44">
          <Select
            ariaLabel="Filter by batch status"
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            options={[
              { value: 'ALL', label: 'All statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'UPCOMING', label: 'Upcoming' },
              { value: 'COMPLETED', label: 'Completed' },
            ]}
          />
        </div>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-5 h-5" />}
          title={debouncedSearch || statusFilter !== 'ALL' ? 'No matching results found' : 'No batches yet'}
          description={
            debouncedSearch || statusFilter !== 'ALL'
              ? 'Try clearing your search or status filter.'
              : 'Create your first batch to assign a trainer, schedule IST timings, and track curriculum progress.'
          }
          actionLabel={
            debouncedSearch || statusFilter !== 'ALL'
              ? 'Clear filters'
              : canManageBatches
                ? 'Create Batch'
                : undefined
          }
          onAction={
            debouncedSearch || statusFilter !== 'ALL'
              ? () => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setStatusFilter('ALL');
                }
              : canManageBatches
                ? () => setModalOpen(true)
                : undefined
          }
        />
      ) : viewMode === 'timetable' ? (
        <WeeklyTimetable batches={sorted} />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
          {paginated.map((b) => {
            const pill = statusToPill(b.status);
            const sched = b.schedules?.[0];
            return (
              <Card
                key={b.id}
                clickable
                onClick={() => navigate(`/batches/${b.id}`)}
                className="flex flex-col justify-between gap-4"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="block text-[11px] font-semibold uppercase tracking-wider text-academy-accent truncate">
                        <HighlightText
                          text={b.courseTitle}
                          query={debouncedSearch}
                          terms={b.matchedTerms}
                        />
                      </span>
                      <h3 className="text-base font-bold text-academy-text mt-0.5 truncate">
                        <HighlightText
                          text={b.name}
                          query={debouncedSearch}
                          terms={b.matchedTerms}
                        />
                      </h3>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>

                  <TimeChip
                    compact
                    startTime={sched?.startTime || '17:30'}
                    endTime={sched?.endTime || '19:30'}
                    startsAtUtc={b.joinWindow?.startsAtUtc}
                    endsAtUtc={b.joinWindow?.endsAtUtc}
                  />

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <UserAvatar
                        name={b.trainerName}
                        photoUrl={b.trainerPhotoUrl}
                        size="sm"
                      />
                      <span className="text-xs font-medium text-academy-text truncate">
                        {b.trainerLabel || b.trainerName}
                      </span>
                    </div>
                    <span className="text-xs text-academy-muted shrink-0">
                      {b.studentsCount} students
                    </span>
                  </div>
                </div>

                <div
                  className="pt-3 border-t border-academy-border/50 flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => copyLink(b.classLink)}
                    className="text-xs font-medium text-academy-muted hover:text-academy-accent transition-colors"
                  >
                    Copy link
                  </button>
                  <JoinClassButton
                    batchId={b.id}
                    classLink={b.classLink}
                    startsAtUtc={b.joinWindow?.startsAtUtc}
                    endsAtUtc={b.joinWindow?.endsAtUtc}
                    startTime={sched?.startTime}
                    endTime={sched?.endTime}
                    fullWidthMobile={false}
                    className="!min-w-[152px]"
                  />
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="academy-card p-4 sm:p-6 space-y-4">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto max-h-[540px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-academy-cardTop z-10">
                <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                  <th className="py-3 pr-4 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex items-center gap-1 hover:text-academy-text"
                    >
                      <span>Batch</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 pr-4 font-medium">Trainer</th>
                  <th className="py-3 pr-4 font-medium">Schedule (IST)</th>
                  <th className="py-3 pr-4 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('studentsCount')}
                      className="inline-flex items-center gap-1 hover:text-academy-text"
                    >
                      <span>Students</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 pr-4 font-medium">Class link</th>
                  <th className="py-3 w-10 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {paginated.map((b) => (
                  <tr
                    key={b.id}
                    onClick={() => navigate(`/batches/${b.id}`)}
                    className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="py-4 pr-4 font-medium text-academy-text whitespace-nowrap">
                      {b.name}
                    </td>
                    <td className="py-4 pr-4 text-academy-text/90 whitespace-nowrap">
                      {b.trainerLabel || b.trainerName}
                    </td>
                    <td className="py-4 pr-4 text-academy-muted whitespace-nowrap">
                      {b.scheduleLabel}
                    </td>
                    <td className="py-4 pr-4 text-academy-text whitespace-nowrap">
                      {b.studentsCount}
                    </td>
                    <td className="py-4 pr-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => copyLink(b.classLink)}
                        className="inline-flex items-center justify-between gap-2 min-w-[215px] rounded-full bg-academy-bg border border-academy-border px-4 py-1.5 text-xs text-academy-text hover:border-academy-primary transition-colors"
                      >
                        <span className="truncate max-w-[160px]">
                          {displayShortLink(b.classLink)}
                        </span>
                        <span className="text-academy-accent font-semibold">· Copy</span>
                      </button>
                    </td>
                    <td className="py-4 text-right relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-label={`Actions for ${b.name}`}
                        onClick={() => setMenuOpenId((id) => (id === b.id ? null : b.id))}
                        className="p-1.5 rounded-lg text-academy-muted hover:text-academy-text hover:bg-white/5"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {menuOpenId === b.id && (
                        <div className="absolute right-0 mt-1 w-40 academy-card p-1.5 z-popover text-left">
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              navigate(`/batches/${b.id}`);
                            }}
                            className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                          >
                            View details
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              copyLink(b.classLink);
                            }}
                            className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                          >
                            Copy class link
                          </button>
                          <a
                            href={getApiUrl(`/batches/${b.id}/ics`)}
                            onClick={() => setMenuOpenId(null)}
                            className="flex items-center gap-1.5 w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-accent hover:bg-white/5"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            Add to calendar (.ics)
                          </a>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Layout */}
          <div className="md:hidden space-y-3">
            {paginated.map((b) => {
              const sched = b.schedules?.[0];
              return (
                <div
                  key={b.id}
                  onClick={() => navigate(`/batches/${b.id}`)}
                  className="rounded-2xl bg-academy-bg/80 border border-academy-border p-4 space-y-3 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-academy-text truncate">{b.name}</p>
                      <p className="text-xs text-academy-muted truncate">
                        {b.trainerLabel || b.trainerName}
                      </p>
                    </div>
                    <span className="text-xs text-academy-text font-semibold shrink-0">
                      {b.studentsCount} students
                    </span>
                  </div>
                  <TimeChip
                    compact
                    startTime={sched?.startTime || '17:30'}
                    endTime={sched?.endTime || '19:30'}
                    startsAtUtc={b.joinWindow?.startsAtUtc}
                    endsAtUtc={b.joinWindow?.endsAtUtc}
                  />
                  <div
                    className="space-y-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <JoinClassButton
                      batchId={b.id}
                      classLink={b.classLink}
                      startsAtUtc={b.joinWindow?.startsAtUtc}
                      endsAtUtc={b.joinWindow?.endsAtUtc}
                      startTime={sched?.startTime}
                      endTime={sched?.endTime}
                      fullWidthMobile
                    />
                    <button
                      type="button"
                      onClick={() => copyLink(b.classLink)}
                      className="inline-flex items-center justify-between gap-2 w-full min-h-[44px] sm:min-h-0 rounded-full bg-academy-sidebar border border-academy-border px-4 py-1.5 text-xs text-academy-text"
                    >
                      <span className="truncate">{displayShortLink(b.classLink)}</span>
                      <span className="text-academy-accent font-semibold">· Copy</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-academy-border/50 text-xs text-academy-muted">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  withArrow={false}
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  withArrow={false}
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="text-xs text-academy-muted">
        Join Class button on the trainer dashboard activates 10 minutes before start.
      </p>

      {/* Create Batch Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Batch"
        size="md"
        hasUnsavedChanges={Boolean(name.trim() || classLink.trim())}
        onSubmit={(e) => {
          e.preventDefault();
          createBatchMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setModalOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={createBatchMutation.isPending}
              className="w-full sm:w-auto"
            >
              {createBatchMutation.isPending ? 'Creating...' : 'Create Batch'}
            </Button>
          </>
        }
      >
        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Batch name <span className="text-red-400">*</span>
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Python with AI – Batch B"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Course <span className="text-red-400">*</span>
            </label>
            <Select
              ariaLabel="Course"
              value={courseId}
              onValueChange={setCourseId}
              placeholder="Select course"
              options={(coursesData?.courses || []).map((c) => ({
                value: c.id,
                label: c.title,
              }))}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Assign trainer
            </label>
            <Select
              ariaLabel="Assign trainer"
              value={trainerId}
              onValueChange={setTrainerId}
              placeholder="Unassigned"
              options={[
                { value: '', label: 'Unassigned' },
                ...(trainersData?.employees || []).map((t) => ({
                  value: t.id,
                  label: `${t.name} (${t.roleLabel})`,
                })),
              ]}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Classroom provider
            </label>
            <Select
              ariaLabel="Classroom provider"
              value={provider}
              onValueChange={(v) => setProvider(v as 'ZOOM' | 'INTERNAL')}
              options={[
                { value: 'ZOOM', label: 'Zoom' },
                { value: 'INTERNAL', label: 'Internal (In-house)' },
              ]}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Enrolled students
            </label>
            <input
              type="number"
              min={0}
              value={studentsCount}
              onChange={(e) => setStudentsCount(e.target.value)}
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Class link
          </label>
          <input
            value={classLink}
            onChange={(e) => setClassLink(e.target.value)}
            placeholder="https://zoom.us/j/..."
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Start date <span className="text-red-400">*</span>
            </label>
            <DateTimeInput
              kind="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Start (IST)
            </label>
            <DateTimeInput
              kind="time"
              aria-label="Start time IST"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              End (IST)
            </label>
            <DateTimeInput
              kind="time"
              aria-label="End time IST"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">Status</label>
          <Select
            ariaLabel="Status"
            value={status}
            onValueChange={(v) => setStatus(v as 'ACTIVE' | 'UPCOMING')}
            options={[
              { value: 'ACTIVE', label: 'Active' },
              { value: 'UPCOMING', label: 'Upcoming' },
            ]}
          />
        </div>
      </Modal>

      <ScheduleConflictModal
        open={Boolean(conflictData)}
        conflict={conflictData?.conflict || null}
        nearestFreeSlots={conflictData?.nearestFreeSlots || []}
        onClose={() => setConflictData(null)}
        onPickSlot={(slot) => {
          setStartDate(slot.dateInput);
          setStartTime(slot.startTime);
          setEndTime(slot.endTime);
          setConflictData(null);
          pushToast({
            tag: 'Slot applied',
            title: 'Free slot filled',
            message: `${slot.label} applied to the form. Click Create Batch to save.`,
          });
        }}
      />
    </div>
  );
}

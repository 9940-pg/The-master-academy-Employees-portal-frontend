import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  CalendarCheck,
  Image as ImageIcon,
  MoreVertical,
  Pencil,
  Search,
  X,
} from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { Button } from '../components/Button';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { Select } from '../components/Select';
import { HighlightText } from '../components/HighlightText';
import { DateTimeInput } from '../components/DateTimeInput';
import { Modal } from '../components/Modal';

interface SessionRow {
  id: string;
  batchId: string;
  batchName: string;
  courseId: string;
  courseShortName: string;
  trainerId: string;
  trainerName: string;
  dateInput: string;
  dateIst: string;
  shortDateIst: string;
  studentsPresent: number;
  topicId: string;
  topicTitle: string;
  notes?: string | null;
  status: 'SUBMITTED' | 'VERIFIED';
  canEdit?: boolean;
  verifiedBy?: string | null;
  screenshots: Array<{ id: string; url: string; originalName?: string | null }>;
  matchedTerms?: string[];
}

export function SessionsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const isAdmin = user?.role === 'ADMIN';
  const canFilterAll = user?.role === 'ADMIN' || user?.role === 'EMPLOYEE';

  const [trainerId, setTrainerId] = useState('all');
  const [batchId, setBatchId] = useState('all');
  const [month, setMonth] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('highlight'));
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'date' | 'studentsPresent' | 'status'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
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

  // Edit session modal state
  const [editingSession, setEditingSession] = useState<SessionRow | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editPresent, setEditPresent] = useState('');
  const [editTopicId, setEditTopicId] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const queryParams = new URLSearchParams();
  if (trainerId !== 'all') queryParams.set('trainerId', trainerId);
  if (batchId !== 'all') queryParams.set('batchId', batchId);
  if (month !== 'all') queryParams.set('month', month);
  if (debouncedSearch) queryParams.set('search', debouncedSearch);

  const { data: sessionsData, isLoading, isError, refetch } = useQuery({
    queryKey: ['sessions', trainerId, batchId, month, debouncedSearch],
    queryFn: () =>
      apiFetch<{ sessions: SessionRow[] }>(`/sessions?${queryParams.toString()}`),
  });

  const { data: trainersData } = useQuery({
    queryKey: ['trainers'],
    queryFn: () =>
      apiFetch<{ employees: Array<{ id: string; name: string; displayName?: string }> }>(
        '/employees?trainersOnly=true',
      ),
    enabled: canFilterAll,
  });

  const { data: batchesData } = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiFetch<{ batches: Array<{ id: string; name: string }> }>('/batches'),
    enabled: canFilterAll,
  });

  const { data: coursesData } = useQuery({
    queryKey: ['courses'],
    queryFn: () =>
      apiFetch<{
        courses: Array<{
          id: string;
          modules: Array<{ topics: Array<{ id: string; title: string }> }>;
        }>;
      }>('/courses'),
  });

  const sessions = useMemo(() => {
    const list = [...(sessionsData?.sessions ?? [])];
    list.sort((a, b) => {
      let cmp: number;
      if (sortBy === 'studentsPresent') cmp = a.studentsPresent - b.studentsPresent;
      else if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      else cmp = a.dateInput.localeCompare(b.dateInput);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [sessionsData, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sessions.length / pageSize));
  const paginated = sessions.slice((page - 1) * pageSize, page * pageSize);

  const selectedSession =
    sessions.find((s) => s.id === selectedId) || sessions[0] || null;

  const openEditModal = (s: SessionRow) => {
    setEditingSession(s);
    setEditDate(s.dateInput);
    setEditPresent(String(s.studentsPresent));
    setEditTopicId(s.topicId);
    setEditNotes(s.notes || '');
  };

  useEffect(() => {
    if (!selectedId && sessions[0]?.id) {
      setSelectedId(sessions[0].id);
    }
  }, [sessions, selectedId]);

  useEffect(() => {
    const editId = searchParams.get('edit');
    if (editId && sessions.length > 0) {
      const target = sessions.find((s) => s.id === editId);
      if (target && target.canEdit) {
        openEditModal(target);
      }
    }
  }, [searchParams, sessions]);

  const verifyMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/sessions/${id}/verify`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast({
        tag: 'Verified',
        title: 'Session verified',
        message: 'Trainer has been notified.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Verification failed',
        message: err instanceof ApiError ? err.message : 'Unable to verify session',
        variant: 'error',
      });
    },
  });

  const editMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/sessions/${editingSession!.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          date: editDate,
          studentsPresent: Number(editPresent),
          topicId: editTopicId,
          notes: editNotes.trim() || null,
        }),
      }),
    onSuccess: () => {
      setEditingSession(null);
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      pushToast({
        tag: 'Updated',
        title: 'Session updated',
        message: 'Changes logged to audit history.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Could not update session',
        message: err instanceof ApiError ? err.message : 'Check permissions and fields',
        variant: 'error',
      });
    },
  });

  const handleExport = () => {
    const url = getApiUrl(`/sessions/export?${queryParams.toString()}`);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const toggleSort = (col: 'date' | 'studentsPresent' | 'status') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const editTopics = useMemo(() => {
    if (!editingSession || !coursesData?.courses) return [];
    const course = coursesData.courses.find((c) => c.id === editingSession.courseId);
    return course ? course.modules.flatMap((m) => m.topics) : [];
  }, [editingSession, coursesData]);

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load sessions." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
        Sessions
      </h1>

      {/* Filter Controls Row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-academy-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search topic, batch, trainer, or notes..."
            aria-label="Search sessions"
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

        {canFilterAll && (
          <div className="w-56">
            <Select
              ariaLabel="Filter by trainer"
              value={trainerId}
              onValueChange={(v) => {
                setTrainerId(v);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All trainers' },
                ...(trainersData?.employees || []).map((t) => ({
                  value: t.id,
                  label: t.displayName || t.name,
                })),
              ]}
            />
          </div>
        )}

        {canFilterAll && (
          <div className="w-56">
            <Select
              ariaLabel="Filter by batch"
              value={batchId}
              onValueChange={(v) => {
                setBatchId(v);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All batches' },
                ...(batchesData?.batches || []).map((b) => ({ value: b.id, label: b.name })),
              ]}
            />
          </div>
        )}

        <div className="w-44">
          <Select
            ariaLabel="Filter by month"
            value={month}
            onValueChange={(v) => {
              setMonth(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All months' },
              { value: '2026-12', label: 'Dec 2026' },
              { value: '2026-11', label: 'Nov 2026' },
              { value: '2026-10', label: 'Oct 2026' },
              { value: '2026-09', label: 'Sep 2026' },
            ]}
          />
        </div>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-5 h-5" />}
          title={debouncedSearch ? 'No matching results found' : 'No sessions match these filters'}
          description="Try clearing your search, trainer, batch, or month filters to view logged sessions."
          actionLabel="Reset filters"
          onAction={() => {
            setSearchInput('');
            setDebouncedSearch('');
            setTrainerId('all');
            setBatchId('all');
            setMonth('all');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sessions Table Card */}
          <div className="lg:col-span-8 academy-card p-4 sm:p-6 space-y-5">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto max-h-[540px]">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-academy-cardTop z-10">
                  <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                    <th className="py-3 pr-4 font-medium">Trainer</th>
                    <th className="py-3 pr-4 font-medium">Batch</th>
                    <th className="py-3 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-academy-text"
                      >
                        <span>Date</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('studentsPresent')}
                        className="inline-flex items-center gap-1 hover:text-academy-text"
                      >
                        <span>Present</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 pr-4 font-medium">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-academy-text"
                      >
                        <span>Status</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-3 pr-4 font-medium">Proof</th>
                    <th className="py-3 w-10 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-academy-border/40 text-sm">
                  {paginated.map((s) => {
                    const pill = statusToPill(s.status);
                    const isSelected = selectedSession?.id === s.id;
                    const thumb = s.screenshots?.[0];
                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedId(s.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-academy-primary/10' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-4 pr-4 font-medium text-academy-text whitespace-nowrap">
                          <HighlightText
                            text={s.trainerName}
                            query={debouncedSearch}
                            terms={s.matchedTerms}
                          />
                        </td>
                        <td className="py-4 pr-4 text-academy-text/90 whitespace-nowrap">
                          <HighlightText
                            text={s.courseShortName}
                            query={debouncedSearch}
                            terms={s.matchedTerms}
                          />
                        </td>
                        <td className="py-4 pr-4 text-academy-muted whitespace-nowrap">
                          {s.shortDateIst}
                        </td>
                        <td className="py-4 pr-4 text-academy-text whitespace-nowrap">
                          {s.studentsPresent}
                        </td>
                        <td className="py-4 pr-4 whitespace-nowrap">
                          <StatusPill label={pill.label} variant={pill.variant} />
                        </td>
                        <td className="py-4 pr-4 whitespace-nowrap">
                          {thumb ? (
                            <img
                              src={getApiUrl(thumb.url)}
                              alt={thumb.originalName || 'Session screenshot'}
                              className="w-9 h-9 rounded-lg object-cover border border-academy-border"
                            />
                          ) : (
                            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-academy-bg border border-academy-border/60 text-academy-muted/50">
                              <ImageIcon className="w-4 h-4" />
                            </span>
                          )}
                        </td>
                        <td
                          className="py-4 text-right relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label={`Actions for session by ${s.trainerName}`}
                            onClick={() => setMenuOpenId((id) => (id === s.id ? null : s.id))}
                            className="p-1.5 rounded-lg text-academy-muted hover:text-academy-text hover:bg-white/5"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {menuOpenId === s.id && (
                            <div className="absolute right-0 mt-1 w-40 academy-card p-1.5 z-popover text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  setSelectedId(s.id);
                                }}
                                className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                              >
                                Inspect detail
                              </button>
                              {s.canEdit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuOpenId(null);
                                    openEditModal(s);
                                  }}
                                  className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                                >
                                  Edit session
                                </button>
                              )}
                              {isAdmin && s.status === 'SUBMITTED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuOpenId(null);
                                    verifyMutation.mutate(s.id);
                                  }}
                                  className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-pill-greenText hover:bg-white/5"
                                >
                                  Verify session
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <div className="md:hidden space-y-3">
              {paginated.map((s) => {
                const pill = statusToPill(s.status);
                const thumb = s.screenshots?.[0];
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedId(s.id)}
                    className={`rounded-2xl border p-4 flex items-center justify-between gap-3 cursor-pointer ${
                      selectedSession?.id === s.id
                        ? 'bg-academy-primary/10 border-academy-primary/60'
                        : 'bg-academy-bg/80 border-academy-border'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-academy-text truncate">
                          {s.trainerName}
                        </span>
                        <StatusPill label={pill.label} variant={pill.variant} />
                      </div>
                      <p className="text-xs text-academy-muted truncate">
                        {s.courseShortName} · {s.dateIst} · {s.studentsPresent} present
                      </p>
                    </div>
                    {thumb ? (
                      <img
                        src={getApiUrl(thumb.url)}
                        alt={thumb.originalName || 'Session screenshot'}
                        className="w-12 h-12 rounded-xl object-cover border border-academy-border shrink-0"
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-academy-bg border border-academy-border/60 text-academy-muted/50 shrink-0">
                        <ImageIcon className="w-4 h-4" />
                      </span>
                    )}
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

            {isAdmin && (
              <div>
                <Button type="button" onClick={handleExport}>
                  Export to Excel
                </Button>
              </div>
            )}
          </div>

          {/* Session Detail Card */}
          <div className="lg:col-span-4 academy-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-academy-text">Session detail</h2>
              {selectedSession?.canEdit && (
                <button
                  type="button"
                  onClick={() => openEditModal(selectedSession)}
                  className="inline-flex items-center justify-center gap-1 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 px-2 text-xs font-semibold text-academy-accent hover:underline"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
              )}
            </div>

            {!selectedSession ? (
              <p className="text-xs text-academy-muted">
                Select a session from the table to inspect attendance details.
              </p>
            ) : (
              <>
                {selectedSession.screenshots.length > 0 ? (
                  <div className="space-y-2">
                    {selectedSession.screenshots.map((shot) => {
                      const imgUrl = getApiUrl(shot.url);
                      return (
                        <button
                          key={shot.id}
                          type="button"
                          onClick={() => setLightboxUrl(imgUrl)}
                          className="w-full rounded-input border border-academy-border overflow-hidden bg-academy-bg/80 hover:border-academy-primary transition-colors block"
                        >
                          <img
                            src={imgUrl}
                            alt={shot.originalName || 'Attendance screenshot'}
                            className="w-full h-44 object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-44 rounded-input border border-dashed border-academy-border bg-academy-bg/50 flex flex-col items-center justify-center text-academy-muted gap-2">
                    <ImageIcon className="w-5 h-5 opacity-60" />
                    <span className="text-xs">Attendance screenshot</span>
                  </div>
                )}

                <div>
                  <p className="text-sm font-semibold text-academy-text">
                    {selectedSession.trainerName} · {selectedSession.dateIst}
                  </p>
                  <p className="text-xs text-academy-muted mt-1">
                    {selectedSession.studentsPresent} students present · Topic:{' '}
                    {selectedSession.topicTitle}
                  </p>
                  {selectedSession.notes && (
                    <p className="text-xs text-academy-muted/90 mt-2 bg-academy-bg/60 rounded-xl p-3 border border-academy-border/50">
                      {selectedSession.notes}
                    </p>
                  )}
                </div>

                {isAdmin && selectedSession.status === 'SUBMITTED' ? (
                  <Button
                    type="button"
                    disabled={verifyMutation.isPending}
                    onClick={() => verifyMutation.mutate(selectedSession.id)}
                  >
                    {verifyMutation.isPending ? 'Verifying...' : 'Verify session'}
                  </Button>
                ) : (
                  <div className="flex items-center gap-2 pt-1">
                    <StatusPill
                      label={statusToPill(selectedSession.status).label}
                      variant={statusToPill(selectedSession.status).variant}
                    />
                    {selectedSession.verifiedBy && (
                      <span className="text-xs text-academy-muted">
                        by {selectedSession.verifiedBy}
                      </span>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Edit Session Modal */}
      <Modal
        open={Boolean(editingSession)}
        onClose={() => setEditingSession(null)}
        title="Edit session"
        description={
          editingSession ? `${editingSession.batchName} · ${editingSession.trainerName}` : undefined
        }
        size="sm"
        hasUnsavedChanges={Boolean(editingSession)}
        onSubmit={(e) => {
          e.preventDefault();
          editMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setEditingSession(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={editMutation.isPending}
              className="w-full sm:w-auto"
            >
              {editMutation.isPending ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-xs text-academy-muted mb-1">Date</label>
            <DateTimeInput
              kind="date"
              aria-label="Session date"
              required
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs text-academy-muted mb-1">
              Students present
            </label>
            <input
              type="number"
              min={0}
              max={5000}
              required
              value={editPresent}
              onChange={(e) => setEditPresent(e.target.value)}
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </div>
        </div>
        {editTopics.length > 0 && (
          <div className="min-w-0">
            <label className="block text-xs text-academy-muted mb-1">Topic covered</label>
            <Select
              ariaLabel="Topic covered"
              value={editTopicId}
              onValueChange={setEditTopicId}
              options={editTopics.map((t) => ({ value: t.id, label: t.title }))}
            />
          </div>
        )}
        <div className="min-w-0">
          <label className="block text-xs text-academy-muted mb-1">Notes</label>
          <input
            type="text"
            value={editNotes}
            onChange={(e) => setEditNotes(e.target.value)}
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>
      </Modal>

      {/* Screenshot Lightbox */}
      <Modal
        open={Boolean(lightboxUrl)}
        onClose={() => setLightboxUrl(null)}
        title="Attendance screenshot"
        size="xl"
        closeLabel="Close image preview"
      >
        {lightboxUrl && (
          <div className="flex justify-center">
            <img
              src={lightboxUrl}
              alt="Attendance screenshot full view"
              className="max-w-full max-h-[70dvh] rounded-2xl border border-academy-border object-contain"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}

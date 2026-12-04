import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowUpDown, LayoutGrid, MoreVertical, Table as TableIcon, Trash2, Users } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { formatIstDate } from '../lib/time';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { Button } from '../components/Button';
import { UserAvatar } from '../components/UserAvatar';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { Card } from '../components/Card';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Drawer } from '../components/Drawer';
import { Modal } from '../components/Modal';
import { Select } from '../components/Select';

interface TrainerRow {
  id: string;
  name: string;
  displayName?: string;
  email: string;
  role: 'ADMIN' | 'EMPLOYEE' | 'MAIN_TRAINER' | 'TRAINER';
  roleLabel: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  isDemo: boolean;
  photoUrl: string | null;
  tracks?: Array<{ id: string; name: string }>;
  joiningDate: string;
  currentBatch: { id: string; name: string; courseTitle: string } | null;
  profileCompletion: number;
}

interface TrainerDetail {
  id: string;
  name: string;
  displayName?: string;
  email: string;
  role: string;
  roleLabel: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  isDemo: boolean;
  photoUrl: string | null;
  tracks?: Array<{ id: string; name: string }>;
  profileCompletion: number;
  upcomingClassesCount?: number;
  canDelete?: boolean;
  assignedBatches?: Array<{
    id: string;
    name: string;
    course: { title: string };
  }>;
  profile: {
    phone?: string;
    address?: string;
    qualification?: string;
    skills?: string;
    workingElsewhere?: string;
    emergencyContact?: string;
    joiningDate?: string;
  } | null;
  batchHistory: Array<{
    id: string;
    assignedAt: string;
    unassignedAt?: string | null;
    batch: { id: string; name: string; course: { title: string } };
  }>;
  sessions: Array<{
    id: string;
    date: string;
    studentsPresent: number;
    status: string;
    batch: { name: string };
    topic: { title: string };
  }>;
}

interface BlockDetails {
  target: { id: string; name: string; displayName: string };
  upcomingClasses: Array<{
    id: string;
    batchName: string;
    courseTitle: string;
    dateIst: string;
    timeRangeIst: string;
  }>;
  availableTrainers: Array<{ id: string; name: string; displayName: string }>;
}

export function TrainersPage() {
  const { id: routeId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [selectedId, setSelectedId] = useState<string | null>(
    routeId || searchParams.get('highlight'),
  );
  const [confirmTarget, setConfirmTarget] = useState<TrainerDetail | null>(null);
  const [reassignBlock, setReassignBlock] = useState<BlockDetails | null>(null);
  const [replacementId, setReplacementId] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [sortBy, setSortBy] = useState<'name' | 'joiningDate' | 'status'>('joiningDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const pageSize = 8;

  useEffect(() => {
    setSelectedId(routeId || searchParams.get('highlight') || null);
  }, [routeId, searchParams]);

  const openDetail = (id: string) => {
    setSelectedId(id);
    navigate(`/trainers/${id}`);
  };

  const closeDetail = () => {
    closeDetail();
    if (routeId) navigate('/trainers');
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['trainers'],
    queryFn: () => apiFetch<{ employees: TrainerRow[] }>('/employees?trainersOnly=true'),
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['trainer-detail', selectedId],
    queryFn: () => apiFetch<{ employee: TrainerDetail }>(`/employees/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      apiFetch(`/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-detail', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      pushToast({
        tag: 'Updated',
        title: 'Trainer status updated',
        message: 'Account status saved successfully.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Update failed',
        message: err instanceof ApiError ? err.message : 'Unable to update status',
        variant: 'error',
      });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/employees/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Restored',
        title: 'Trainer restored',
        message: 'Trainer account and assignments restored.',
        variant: 'success',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, reassignToTrainerId }: { id: string; reassignToTrainerId?: string }) =>
      apiFetch<{ ok: boolean; id: string; message: string }>(`/employees/${id}`, {
        method: 'DELETE',
        body: JSON.stringify(reassignToTrainerId ? { reassignToTrainerId } : {}),
      }),
    onSuccess: (res, vars) => {
      setConfirmTarget(null);
      setReassignBlock(null);
      setReplacementId('');
      closeDetail();
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Moved to Recently deleted',
        title: res.message || 'Trainer removed',
        message: 'You can restore this account right now.',
        variant: 'success',
        durationMs: 10000,
        actionLabel: 'Undo',
        onAction: () => {
          void restoreMutation.mutateAsync(vars.id);
        },
      });
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 409 && err.details && confirmTarget) {
        const det = err.details as {
          upcomingClasses: BlockDetails['upcomingClasses'];
          availableTrainers: BlockDetails['availableTrainers'];
        };
        setConfirmTarget(null);
        setReplacementId(det.availableTrainers?.[0]?.id || '');
        setReassignBlock({
          target: {
            id: confirmTarget.id,
            name: confirmTarget.name,
            displayName: confirmTarget.displayName || confirmTarget.name,
          },
          upcomingClasses: det.upcomingClasses || [],
          availableTrainers: det.availableTrainers || [],
        });
        return;
      }
      pushToast({
        tag: 'Error',
        title: 'Delete failed',
        message: err instanceof ApiError ? err.message : 'Unable to delete trainer',
        variant: 'error',
      });
    },
  });

  const sorted = useMemo(() => {
    const list = [...(data?.employees ?? [])];
    list.sort((a, b) => {
      let cmp: number;
      if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortBy === 'status') cmp = a.status.localeCompare(b.status);
      else cmp = new Date(a.joiningDate).getTime() - new Date(b.joiningDate).getTime();
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [data, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: 'name' | 'joiningDate' | 'status') => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load trainers." onRetry={() => refetch()} />;

  const detail = detailData?.employee;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Trainers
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
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${viewMode === 'grid' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
                }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>
          {isAdmin && (
            <Button type="button" onClick={() => navigate('/add-employee')}>
              Add Employee
            </Button>
          )}
        </div>
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No trainers yet"
          description="Invite your first trainer or main trainer to assign batches and track sessions."
          actionLabel={isAdmin ? 'Add Employee' : undefined}
          onAction={isAdmin ? () => navigate('/add-employee') : undefined}
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
            {paginated.map((t) => {
              const pill = statusToPill(t.status);
              return (
                <Card
                  key={t.id}
                  clickable
                  onClick={() => openDetail(t.id)}
                  className="flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar name={t.name} photoUrl={t.photoUrl} size="lg" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-academy-text truncate">
                            {t.displayName || t.name}
                          </h3>
                          <p className="text-xs text-academy-muted truncate">
                            {t.tracks && t.tracks.length > 0
                              ? `${t.roleLabel} · ${t.tracks.map((tr) => tr.name).join(', ')}`
                              : t.roleLabel}
                          </p>
                        </div>
                      </div>
                      <StatusPill label={pill.label} variant={pill.variant} />
                    </div>

                    <div className="space-y-1.5 text-xs pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-academy-muted">Batch</span>
                        <span className="text-academy-text font-medium truncate">
                          {t.currentBatch ? t.currentBatch.name : 'Not assigned'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-academy-muted">Joined</span>
                        <span className="text-academy-text/90">
                          {formatIstDate(t.joiningDate, 'dd MMM yyyy')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-academy-border/50 flex items-center justify-between gap-2">
                    {t.isDemo ? <StatusPill label="Demo" variant="purple" /> : <span />}
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      withArrow={false}
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(t.id);
                      }}
                    >
                      View
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-academy-muted">
              <span>
                Page {page} of {totalPages} · {sorted.length} trainers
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
                      <span>Name</span>
                      <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 pr-4 font-medium">Role</th>
                  <th className="py-3 pr-4 font-medium">Current batch</th>
                  <th className="py-3 pr-4 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('joiningDate')}
                      className="inline-flex items-center gap-1 hover:text-academy-text"
                    >
                      <span>Joined</span>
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
                  <th className="py-3 w-10 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {paginated.map((t) => {
                  const pill = statusToPill(t.status);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => openDetail(t.id)}
                      className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-4 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={t.name} photoUrl={t.photoUrl} size="sm" />
                          <span className="font-medium text-academy-text">
                            {t.displayName || t.name}
                          </span>
                          {t.isDemo && <StatusPill label="Demo" variant="purple" />}
                        </div>
                      </td>
                      <td className="py-4 pr-4 text-academy-text/90 whitespace-nowrap">
                        {t.roleLabel}
                      </td>
                      <td className="py-4 pr-4 text-academy-text/90 whitespace-nowrap">
                        {t.currentBatch ? t.currentBatch.name : 'Not assigned'}
                      </td>
                      <td className="py-4 pr-4 text-academy-muted whitespace-nowrap">
                        {formatIstDate(t.joiningDate, 'dd MMM yyyy')}
                      </td>
                      <td className="py-4 pr-4 whitespace-nowrap">
                        <StatusPill label={pill.label} variant={pill.variant} />
                      </td>
                      <td
                        className="py-4 text-right relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          aria-label={`Actions for ${t.name}`}
                          onClick={() => setMenuOpenId((id) => (id === t.id ? null : t.id))}
                          className="p-1.5 rounded-lg text-academy-muted hover:text-academy-text hover:bg-white/5"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {menuOpenId === t.id && (
                          <div className="absolute right-0 mt-1 w-44 academy-card p-1.5 z-popover text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setMenuOpenId(null);
                                openDetail(t.id);
                              }}
                              className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                            >
                              View full profile
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  toggleStatusMutation.mutate({
                                    id: t.id,
                                    status: t.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                                  });
                                }}
                                className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                              >
                                {t.status === 'ACTIVE' ? 'Mark Inactive' : 'Mark Active'}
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
            {paginated.map((t) => {
              const pill = statusToPill(t.status);
              return (
                <div
                  key={t.id}
                  onClick={() => openDetail(t.id)}
                  className="rounded-2xl bg-academy-bg/80 border border-academy-border p-4 space-y-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar name={t.name} photoUrl={t.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-academy-text truncate">{t.name}</p>
                        <p className="text-xs text-academy-muted">{t.roleLabel}</p>
                      </div>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-academy-muted">
                    <span>{t.currentBatch ? t.currentBatch.name : 'Not assigned'}</span>
                    <span>{formatIstDate(t.joiningDate, 'dd MMM yyyy')}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-academy-border/50 text-xs text-academy-muted">
              <span>
                Page {page} of {totalPages} · {sorted.length} trainers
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
        Click a trainer to see full profile, assignment history and sessions.
      </p>

      {/* Trainer Detail Drawer */}
      <Drawer
        open={Boolean(selectedId)}
        onClose={() => closeDetail()}
        title={detail?.displayName || detail?.name || 'Loading...'}
        subtitle={
          detail
            ? `${detail.email} · ${detail.roleLabel} · Profile ${detail.profileCompletion}% complete`
            : undefined
        }
        headerLeading={
          <UserAvatar
            name={detail?.name || 'Trainer'}
            photoUrl={detail?.photoUrl}
            size="lg"
          />
        }
        closeLabel="Close trainer details"
      >
        {detailLoading || !detail ? (
          <p className="text-sm text-academy-muted">Loading trainer details...</p>
        ) : (
          <>
                <div className="flex items-center justify-between academy-card p-4">
                  <div className="flex items-center gap-2">
                    <StatusPill
                      label={statusToPill(detail.status).label}
                      variant={statusToPill(detail.status).variant}
                    />
                    {detail.isDemo && <StatusPill label="Demo" variant="purple" />}
                  </div>
                  {isAdmin && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      withArrow={false}
                      disabled={toggleStatusMutation.isPending}
                      onClick={() =>
                        toggleStatusMutation.mutate({
                          id: detail.id,
                          status: detail.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE',
                        })
                      }
                    >
                      {detail.status === 'ACTIVE' ? 'Mark Inactive' : 'Mark Active'}
                    </Button>
                  )}
                </div>

                {/* Profile Details */}
                <div className="academy-card p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-academy-text">Profile details</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-academy-muted block">Phone</span>
                      <span className="text-academy-text">{detail.profile?.phone || '—'}</span>
                    </div>
                    <div>
                      <span className="text-academy-muted block">Address</span>
                      <span className="text-academy-text">{detail.profile?.address || '—'}</span>
                    </div>
                    <div>
                      <span className="text-academy-muted block">Qualification</span>
                      <span className="text-academy-text">
                        {detail.profile?.qualification || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-academy-muted block">Skills</span>
                      <span className="text-academy-text">{detail.profile?.skills || '—'}</span>
                    </div>
                    <div>
                      <span className="text-academy-muted block">Working elsewhere</span>
                      <span className="text-academy-text">
                        {detail.profile?.workingElsewhere || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-academy-muted block">Emergency contact</span>
                      <span className="text-academy-text">
                        {detail.profile?.emergencyContact || '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Assignment History */}
                <div className="academy-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-academy-text">Assignment history</h3>
                  {detail.batchHistory.length === 0 ? (
                    <p className="text-xs text-academy-muted">No batch assignments yet.</p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {detail.batchHistory.map((h) => (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => navigate(`/batches/${h.batch.id}`)}
                          className="w-full text-left flex items-center justify-between border-b border-academy-border/40 pb-2 last:border-none last:pb-0 hover:text-academy-accent"
                        >
                          <div>
                            <p className="font-semibold text-academy-text">{h.batch.name}</p>
                            <p className="text-academy-muted">{h.batch.course.title}</p>
                          </div>
                          <span className="text-academy-muted">
                            {formatIstDate(h.assignedAt, 'dd MMM yyyy')}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Sessions */}
                <div className="academy-card p-5 space-y-3">
                  <h3 className="text-sm font-bold text-academy-text">Recent sessions</h3>
                  {detail.sessions.length === 0 ? (
                    <p className="text-xs text-academy-muted">No sessions submitted yet.</p>
                  ) : (
                    <div className="space-y-2.5 text-xs">
                      {detail.sessions.map((s) => {
                        const pill = statusToPill(s.status);
                        return (
                          <div
                            key={s.id}
                            className="flex items-center justify-between border-b border-academy-border/40 pb-2 last:border-none last:pb-0"
                          >
                            <div>
                              <p className="font-semibold text-academy-text">{s.topic.title}</p>
                              <p className="text-academy-muted">
                                {s.batch.name} · {formatIstDate(s.date, 'dd MMM yyyy')} ·{' '}
                                {s.studentsPresent} present
                              </p>
                            </div>
                            <StatusPill label={pill.label} variant={pill.variant} />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {(detail.canDelete ?? (isAdmin && detail.id !== user?.id)) && (
                  <div className="rounded-2xl border border-red-500/40 bg-red-500/[0.05] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-red-400">Danger zone</h3>
                    <p className="text-xs text-academy-muted leading-relaxed">
                      Soft-deleting {detail.displayName || detail.name} revokes login access immediately
                      and moves them to Recently deleted. Impact:{' '}
                      {detail.upcomingClassesCount ?? 0} upcoming classes,{' '}
                      {detail.assignedBatches?.length ?? 0} assigned batches.
                    </p>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(detail)}
                      className="inline-flex items-center gap-2 rounded-full border border-red-500/70 px-4 min-h-[44px] sm:min-h-0 sm:h-9 text-xs font-semibold text-red-400 hover:bg-red-500/15 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete trainer
                    </button>
                  </div>
                )}
              </>
            )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Delete ${confirmTarget?.displayName || confirmTarget?.name || 'trainer'}?`}
        description={`Impact: ${confirmTarget?.upcomingClassesCount ?? 0} upcoming classes, ${confirmTarget?.assignedBatches?.length ?? 0} assigned batches. Type "${confirmTarget?.name || ''}" below to confirm moving them to Recently deleted.`}
        confirmLabel="Move to Recently deleted"
        requireText={confirmTarget?.name}
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (confirmTarget) deleteMutation.mutate({ id: confirmTarget.id });
        }}
        onCancel={() => setConfirmTarget(null)}
      />

      <Modal
        open={Boolean(reassignBlock)}
        onClose={() => setReassignBlock(null)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-academy-pill-amberBg flex items-center justify-center text-amber-300 shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <span>Upcoming classes must be reassigned first</span>
          </span>
        }
        description={
          reassignBlock
            ? `${reassignBlock.target.displayName} has ${reassignBlock.upcomingClasses.length} upcoming scheduled classes.`
            : undefined
        }
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setReassignBlock(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            {reassignBlock && reassignBlock.availableTrainers.length > 0 && (
              <Button
                type="button"
                variant="destructive"
                size="md"
                withArrow={false}
                disabled={!replacementId || deleteMutation.isPending}
                onClick={() =>
                  deleteMutation.mutate({
                    id: reassignBlock.target.id,
                    reassignToTrainerId: replacementId,
                  })
                }
                className="w-full sm:w-auto"
              >
                Reassign &amp; delete
              </Button>
            )}
          </>
        }
      >
        {reassignBlock && (
          <>

            <div className="rounded-xl bg-academy-bg border border-academy-border p-3 space-y-1.5 max-h-40 overflow-y-auto text-xs">
              {reassignBlock.upcomingClasses.map((uc) => (
                <div key={uc.id} className="flex justify-between gap-2 text-academy-text/90">
                  <span className="font-medium truncate">{uc.batchName}</span>
                  <span className="text-academy-muted shrink-0">
                    {uc.dateIst} · {uc.timeRangeIst}
                  </span>
                </div>
              ))}
            </div>

            {reassignBlock.availableTrainers.length === 0 ? (
              <p className="text-xs text-red-400">
                No other active trainer is available in this track yet. Add or assign another
                trainer before deleting.
              </p>
            ) : (
              <div>
                <label className="block text-xs font-medium text-academy-muted mb-1.5">
                  Reassign upcoming classes &amp; batches to:
                </label>
                <Select
                  ariaLabel="Replacement trainer"
                  value={replacementId}
                  onValueChange={setReplacementId}
                  options={reassignBlock.availableTrainers.map((t) => ({
                    value: t.id,
                    label: t.displayName,
                  }))}
                />
              </div>
            )}

          </>
        )}
      </Modal>
    </div>
  );
}

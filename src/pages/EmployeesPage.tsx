import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, Check, Copy, KeyRound, Trash2, UserPlus, Users } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Drawer } from '../components/Drawer';
import { Modal } from '../components/Modal';
import { Select } from '../components/Select';
import { HighlightText } from '../components/HighlightText';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { UserAvatar } from '../components/UserAvatar';
import { formatIstDate } from '../lib/time';

interface EmployeeRow {
  id: string;
  name: string;
  email: string;
  role: string;
  designation: string;
  displayName: string;
  status: string;
  photoUrl: string | null;
  tracks: Array<{ id: string; name: string }>;
  currentBatch: { id: string; name: string } | null;
  joiningDate: string;
  isDemo: boolean;
  matchedTerms?: string[];
}

interface EmployeeDetail {
  id: string;
  name: string;
  email: string;
  role: string;
  roleLabel: string;
  displayName: string;
  status: string;
  hasPassword?: boolean;
  setPasswordLink?: string | null;
  isDemo: boolean;
  photoUrl: string | null;
  bio?: string | null;
  tracks: Array<{ id: string; name: string }>;
  createdAt: string;
  profileCompletion: number;
  upcomingClassesCount: number;
  canDelete: boolean;
  profile: {
    phone?: string;
    address?: string;
    qualification?: string;
    skills?: string;
    joiningDate?: string;
  } | null;
  assignedBatches: Array<{ id: string; name: string; course: { title: string } }>;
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

export function EmployeesPage() {
  const { id: routeId } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [trackFilter, setTrackFilter] = useState('all');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const [selectedId, setSelectedId] = useState<string | null>(routeId || null);
  const [confirmTarget, setConfirmTarget] = useState<EmployeeDetail | null>(null);
  const [reassignBlock, setReassignBlock] = useState<BlockDetails | null>(null);
  const [replacementId, setReplacementId] = useState('');
  const [loginPasswordInput, setLoginPasswordInput] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const setPasswordMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiFetch(`/employees/${id}/set-password`, {
        method: 'POST',
        body: JSON.stringify({ password }),
      }),
    onSuccess: () => {
      setLoginPasswordInput('');
      queryClient.invalidateQueries({ queryKey: ['employee-detail', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      pushToast({
        tag: 'Login ready',
        title: 'Password updated',
        message: 'This employee can now log in immediately using their email & password.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Password error',
        title: 'Could not set password',
        message: err instanceof ApiError ? err.message : 'Check password requirements',
        variant: 'error',
      });
    },
  });

  useEffect(() => {
    setSelectedId(routeId || null);
  }, [routeId]);

  const openDetail = (id: string) => {
    setSelectedId(id);
    navigate(`/employees/${id}`);
  };

  const closeDetail = () => {
    setSelectedId(null);
    if (routeId) navigate('/employees');
  };

  const { data: tracksData } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => apiFetch<{ tracks: Array<{ id: string; name: string }> }>('/tracks'),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['employees-directory', debouncedSearch, roleFilter, trackFilter],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (debouncedSearch) qs.set('search', debouncedSearch);
      if (roleFilter !== 'all') qs.set('role', roleFilter);
      if (trackFilter !== 'all') qs.set('trackId', trackFilter);
      return apiFetch<{ employees: EmployeeRow[] }>(`/employees?${qs.toString()}`);
    },
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['employee-detail', selectedId],
    queryFn: () => apiFetch<{ employee: EmployeeDetail }>(`/employees/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/employees/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Restored',
        title: 'User restored',
        message: 'Account access and assignments restored.',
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
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Moved to Recently deleted',
        title: res.message || 'User removed',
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
            displayName: confirmTarget.displayName,
          },
          upcomingClasses: det.upcomingClasses || [],
          availableTrainers: det.availableTrainers || [],
        });
        return;
      }
      pushToast({
        tag: 'Error',
        title: 'Delete failed',
        message: err instanceof ApiError ? err.message : 'Unable to delete user',
        variant: 'error',
      });
    },
  });

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load employees." onRetry={() => refetch()} />;

  const employees = data?.employees ?? [];
  const detail = detailData?.employee;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            Employees &amp; Faculty
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            Click any row to open the full detail drawer ({employees.length} active)
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              onClick={() => navigate('/deleted-users')}
            >
              <Trash2 className="w-4 h-4 mr-1.5 inline" />
              Recently deleted
            </Button>
            <Button type="button" onClick={() => navigate('/employees/new')}>
              <UserPlus className="w-4 h-4 mr-1.5 inline" />
              Add Employee
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, designation..."
          className="academy-input h-[44px] px-3.5 text-sm w-full sm:w-64"
        />

        <div className="w-44">
          <Select
            ariaLabel="Filter by role"
            value={roleFilter}
            onValueChange={setRoleFilter}
            options={[
              { value: 'all', label: 'All roles' },
              { value: 'ADMIN', label: 'Admin' },
              { value: 'EMPLOYEE', label: 'Employee (Staff)' },
              { value: 'MAIN_TRAINER', label: 'Main Trainer' },
              { value: 'TRAINER', label: 'Trainer' },
            ]}
          />
        </div>

        <div className="w-48">
          <Select
            ariaLabel="Filter by track"
            value={trackFilter}
            onValueChange={setTrackFilter}
            options={[
              { value: 'all', label: 'All tracks' },
              ...(tracksData?.tracks || []).map((t) => ({ value: t.id, label: t.name })),
            ]}
          />
        </div>
      </div>

      {employees.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title={debouncedSearch ? 'No matching results found' : 'No matching employees'}
          description="Add staff or adjust your search/track filters."
          actionLabel={isAdmin ? 'Add Employee' : undefined}
          onAction={isAdmin ? () => navigate('/employees/new') : undefined}
        />
      ) : (
        <Card>
          <div className="md:hidden space-y-2.5">
            {employees.map((e) => {
              const pill = statusToPill(e.status);
              return (
                <div
                  key={e.id}
                  onClick={() => openDetail(e.id)}
                  className="rounded-2xl border border-academy-border/60 bg-academy-bg/60 p-3.5 space-y-2.5 cursor-pointer hover:border-academy-primary/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar name={e.name} photoUrl={e.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-academy-text truncate">
                          <HighlightText
                            text={e.displayName}
                            query={debouncedSearch}
                            terms={e.matchedTerms}
                          />
                        </p>
                        <p className="text-xs text-academy-muted truncate">
                          <HighlightText
                            text={e.email}
                            query={debouncedSearch}
                            terms={e.matchedTerms}
                          />
                        </p>
                      </div>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {e.tracks.map((tr) => (
                      <StatusPill key={tr.id} label={tr.name} variant="purple" />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-academy-muted pt-1 border-t border-academy-border/40">
                    <span className="truncate">{e.currentBatch?.name || 'Not assigned'}</span>
                    <div onClick={(ev) => ev.stopPropagation()}>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        withArrow={false}
                        onClick={() => openDetail(e.id)}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                  <th className="py-3 pr-4 font-medium">Person</th>
                  <th className="py-3 pr-4 font-medium">Tracks</th>
                  <th className="py-3 pr-4 font-medium">Batch</th>
                  <th className="py-3 pr-4 font-medium">Joined</th>
                  <th className="py-3 pr-4 font-medium">Status</th>
                  <th className="py-3 text-right font-medium">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {employees.map((e) => {
                  const pill = statusToPill(e.status);
                  return (
                    <tr
                      key={e.id}
                      onClick={() => openDetail(e.id)}
                      className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={e.name} photoUrl={e.photoUrl} size="sm" />
                          <div>
                            <p className="font-medium text-academy-text">
                              <HighlightText
                                text={e.displayName}
                                query={debouncedSearch}
                                terms={e.matchedTerms}
                              />
                            </p>
                            <p className="text-xs text-academy-muted">
                              <HighlightText
                                text={e.email}
                                query={debouncedSearch}
                                terms={e.matchedTerms}
                              />
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {e.tracks.length === 0 ? (
                            <span className="text-xs text-academy-muted">—</span>
                          ) : (
                            e.tracks.map((tr) => (
                              <StatusPill key={tr.id} label={tr.name} variant="purple" />
                            ))
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-academy-text whitespace-nowrap">
                        {e.currentBatch?.name || 'Not assigned'}
                      </td>
                      <td className="py-3.5 pr-4 text-xs text-academy-muted whitespace-nowrap">
                        {formatIstDate(e.joiningDate, 'dd MMM yyyy')}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <StatusPill label={pill.label} variant={pill.variant} />
                      </td>
                      <td
                        className="py-3.5 text-right whitespace-nowrap"
                        onClick={(ev) => ev.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          withArrow={false}
                          onClick={() => openDetail(e.id)}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detail Drawer (desktop) / Full-screen Sheet (mobile) */}
      <Drawer
        open={Boolean(selectedId)}
        onClose={closeDetail}
        title={detail?.displayName || 'Loading...'}
        subtitle={
          detail
            ? `${detail.email} · ${detail.role} · Profile ${detail.profileCompletion}% complete`
            : undefined
        }
        headerLeading={<UserAvatar name={detail?.name || 'User'} photoUrl={detail?.photoUrl} size="lg" />}
        closeLabel="Close employee detail"
      >
        {detailLoading || !detail ? (
          <p className="text-sm text-academy-muted">Loading details...</p>
        ) : (
          <>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill
                    label={statusToPill(detail.status).label}
                    variant={statusToPill(detail.status).variant}
                  />
                  {detail.tracks.map((tr) => (
                    <StatusPill key={tr.id} label={tr.name} variant="purple" />
                  ))}
                  {detail.isDemo && <StatusPill label="Demo" variant="purple" />}
                </div>

                <div className="academy-card p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-academy-text">Contact &amp; Profile</h3>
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
                      <span className="text-academy-text">{detail.profile?.qualification || '—'}</span>
                    </div>
                    <div>
                      <span className="text-academy-muted block">Joined</span>
                      <span className="text-academy-text">
                        {formatIstDate(detail.profile?.joiningDate || detail.createdAt, 'dd MMM yyyy')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="academy-card p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-academy-text">
                    Assigned Batches ({detail.assignedBatches.length})
                  </h3>
                  {detail.assignedBatches.length === 0 ? (
                    <p className="text-academy-muted">No active batch assignments.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.assignedBatches.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => navigate(`/batches/${b.id}`)}
                          className="w-full text-left flex justify-between items-center rounded-xl border border-academy-border/50 px-3 py-2 hover:border-academy-primary/60"
                        >
                          <span className="font-semibold text-academy-text">{b.name}</span>
                          <span className="text-academy-muted">{b.course.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="academy-card p-5 space-y-3 text-xs">
                  <h3 className="text-sm font-bold text-academy-text">
                    Recent Sessions ({detail.sessions.length})
                  </h3>
                  {detail.sessions.length === 0 ? (
                    <p className="text-academy-muted">No sessions recorded.</p>
                  ) : (
                    <div className="space-y-2">
                      {detail.sessions.slice(0, 6).map((s) => (
                        <div key={s.id} className="flex justify-between gap-2 border-b border-academy-border/40 pb-2 last:border-none">
                          <div>
                            <p className="font-semibold text-academy-text">{s.topic.title}</p>
                            <p className="text-academy-muted">
                              {s.batch.name} · {formatIstDate(s.date, 'dd MMM yyyy')} · {s.studentsPresent} present
                            </p>
                          </div>
                          <StatusPill label={statusToPill(s.status).label} variant={statusToPill(s.status).variant} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <div className="academy-card p-5 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-academy-text flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-academy-accent" />
                        Portal Login Access
                      </h3>
                      <StatusPill
                        label={detail.hasPassword ? 'Password active' : 'No password set'}
                        variant={detail.hasPassword ? 'green' : 'amber'}
                      />
                    </div>
                    <p className="text-academy-muted leading-relaxed">
                      {detail.hasPassword
                        ? `${detail.email} can sign in with their email & password. Enter a new password below to reset it.`
                        : `${detail.email} does not have a password saved yet and cannot log in until you set one below or share their setup link.`}
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (loginPasswordInput.trim()) {
                          setPasswordMutation.mutate({
                            id: detail.id,
                            password: loginPasswordInput.trim(),
                          });
                        }
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        value={loginPasswordInput}
                        onChange={(e) => setLoginPasswordInput(e.target.value)}
                        placeholder="Set login password (e.g. Tma@2026)"
                        className="flex-1 academy-input min-h-[40px] px-3 text-xs"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        withArrow={false}
                        disabled={setPasswordMutation.isPending || loginPasswordInput.trim().length < 8}
                      >
                        {setPasswordMutation.isPending ? 'Saving...' : 'Save password'}
                      </Button>
                    </form>
                    {detail.setPasswordLink && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const url = `${window.location.origin}${detail.setPasswordLink}`;
                            await navigator.clipboard.writeText(url);
                            setCopiedInvite(true);
                            setTimeout(() => setCopiedInvite(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-academy-border px-3 py-1.5 text-[11px] font-semibold text-academy-accent hover:border-academy-primary"
                        >
                          {copiedInvite ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedInvite ? 'Setup link copied' : 'Copy setup link'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {detail.canDelete && (
                  <div className="rounded-2xl border border-red-500/40 bg-red-500/[0.05] p-5 space-y-3">
                    <h3 className="text-sm font-bold text-red-400">Danger zone</h3>
                    <p className="text-xs text-academy-muted leading-relaxed">
                      Soft-deleting {detail.displayName} revokes portal login immediately and moves them
                      to Recently deleted. Impact: {detail.upcomingClassesCount} upcoming classes,{' '}
                      {detail.assignedBatches.length} assigned batches.
                    </p>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(detail)}
                      className="inline-flex items-center gap-2 rounded-full border border-red-500/70 px-4 min-h-[44px] sm:min-h-0 sm:h-9 text-xs font-semibold text-red-400 hover:bg-red-500/15 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete employee
                    </button>
                  </div>
                )}
          </>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Delete ${confirmTarget?.displayName || 'user'}?`}
        description={`Impact: ${confirmTarget?.upcomingClassesCount || 0} upcoming classes, ${confirmTarget?.assignedBatches.length || 0} assigned batches. Type "${confirmTarget?.name || ''}" below to confirm moving them to Recently deleted.`}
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
                trainer in this track before deleting.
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

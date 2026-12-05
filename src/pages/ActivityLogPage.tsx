import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Button } from '../components/Button';
import { HighlightText } from '../components/HighlightText';
import { StatusPill } from '../components/StatusPill';
import { UserAvatar } from '../components/UserAvatar';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { Select } from '../components/Select';

interface AuditRow {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  timeIst: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    photoUrl: string | null;
  } | null;
}

interface AuditResponse {
  logs: AuditRow[];
  total: number;
  page: number;
  totalPages: number;
  users: Array<{ id: string; name: string; role: string }>;
}

function actionPillVariant(action: string): 'green' | 'amber' | 'red' | 'purple' {
  if (action.includes('LOCKED') || action.includes('FAILED')) return 'red';
  if (action.includes('CREATE') || action.includes('VERIFY')) return 'green';
  if (action.includes('EDIT') || action.includes('UPDATE') || action.includes('CHANGE')) return 'amber';
  return 'purple';
}

export function ActivityLogPage() {
  const [userId, setUserId] = useState('all');
  const [action, setAction] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);

  const params = new URLSearchParams({ page: String(page), limit: '20' });
  if (userId !== 'all') params.set('userId', userId);
  if (action !== 'all') params.set('action', action);
  if (debouncedSearch) params.set('search', debouncedSearch);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['audit-logs', userId, action, debouncedSearch, page],
    queryFn: () => apiFetch<AuditResponse>(`/audit-logs?${params.toString()}`),
  });

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load activity log." onRetry={() => refetch()} />;

  const logs = data?.logs ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Activity Log
        </h1>
        <p className="text-xs text-academy-muted mt-1">
          Audit trail of logins, employee invites, session submissions, edits, and settings changes (IST).
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by action, entity, or staff..."
          className="academy-input h-[44px] px-3.5 text-sm w-full sm:w-64"
        />

        <div className="w-52">
          <Select
            ariaLabel="Filter by staff member"
            value={userId}
            onValueChange={(v) => {
              setUserId(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All staff' },
              ...(data?.users ?? []).map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
        </div>

        <div className="w-52">
          <Select
            ariaLabel="Filter by action"
            value={action}
            onValueChange={(v) => {
              setAction(v);
              setPage(1);
            }}
            options={[
              { value: 'all', label: 'All actions' },
              { value: 'LOGIN', label: 'LOGIN' },
              { value: 'LOGIN_FAILED', label: 'LOGIN_FAILED' },
              { value: 'LOGIN_LOCKED', label: 'LOGIN_LOCKED' },
              { value: 'CREATE_EMPLOYEE', label: 'CREATE_EMPLOYEE' },
              { value: 'CREATE_SESSION', label: 'CREATE_SESSION' },
              { value: 'EDIT_SESSION', label: 'EDIT_SESSION' },
              { value: 'UPDATE_PROFILE', label: 'UPDATE_PROFILE' },
              { value: 'UPDATE_SETTINGS', label: 'UPDATE_SETTINGS' },
              { value: 'CHANGE_PASSWORD', label: 'CHANGE_PASSWORD' },
            ]}
          />
        </div>
      </div>

      {logs.length === 0 ? (
        <EmptyState
          icon={<Activity className="w-5 h-5" />}
          title={debouncedSearch ? 'No matching results found' : 'No matching activity'}
          description="Try resetting your filters to inspect the full staff audit history."
          actionLabel="Reset filters"
          onAction={() => {
            setUserId('all');
            setAction('all');
            setSearch('');
            setDebouncedSearch('');
          }}
        />
      ) : (
        <div className="academy-card p-4 sm:p-6 space-y-4">
          <div className="hidden md:block overflow-x-auto max-h-[540px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-academy-cardTop z-10">
                <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                  <th className="py-3 pr-4 font-medium">User</th>
                  <th className="py-3 pr-4 font-medium">Action</th>
                  <th className="py-3 pr-4 font-medium">Entity</th>
                  <th className="py-3 font-medium">Time (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-white/[0.02]">
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      {l.user ? (
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={l.user.name} photoUrl={l.user.photoUrl} size="xs" />
                          <div>
                            <p className="text-xs font-semibold text-academy-text">
                              <HighlightText text={l.user.name} query={debouncedSearch} />
                            </p>
                            <p className="text-[11px] text-academy-muted">{l.user.role}</p>
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-academy-muted">System</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <StatusPill label={l.action} variant={actionPillVariant(l.action)} />
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-academy-text/90">
                      <HighlightText text={l.entity} query={debouncedSearch} />
                      {l.entityId ? (
                        <span className="text-academy-muted ml-1.5">#{l.entityId.slice(-6)}</span>
                      ) : null}
                    </td>
                    <td className="py-3.5 text-xs text-academy-muted whitespace-nowrap">
                      {l.timeIst}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {logs.map((l) => (
              <div
                key={l.id}
                className="rounded-2xl bg-academy-bg/80 border border-academy-border p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-academy-text">
                    {l.user?.name || 'System'}
                  </span>
                  <StatusPill label={l.action} variant={actionPillVariant(l.action)} />
                </div>
                <p className="text-xs text-academy-muted">
                  {l.entity} · {l.timeIst}
                </p>
              </div>
            ))}
          </div>

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-academy-border/50 text-xs text-academy-muted">
              <span>
                Page {data.page} of {data.totalPages} · {data.total} events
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
                  disabled={page === data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { StatusPill } from '../components/StatusPill';
import { UserAvatar } from '../components/UserAvatar';
import { Modal } from '../components/Modal';

interface DeletedUserRow {
  id: string;
  name: string;
  email: string;
  role: string;
  designation: string;
  displayName: string;
  photoUrl: string | null;
  tracks: string[];
  studentBatch: string | null;
  deletedAtIst: string | null;
  deletedByLabel: string;
}

export function DeletedUsersPage() {
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const [permTarget, setPermTarget] = useState<DeletedUserRow | null>(null);
  const [typedConfirm, setTypedConfirm] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['deleted-users'],
    queryFn: () => apiFetch<{ users: DeletedUserRow[] }>('/employees/deleted'),
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/employees/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
      pushToast({ tag: 'Restored', title: 'Account restored', variant: 'success' });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Restore failed',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const permanentMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/employees/${id}/permanent`, { method: 'DELETE' }),
    onSuccess: () => {
      setPermTarget(null);
      setTypedConfirm('');
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Deleted permanently',
        title: 'User record permanently removed',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Permanent delete failed',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load deleted accounts." onRetry={() => refetch()} />;

  const users = data?.users ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Recently Deleted
        </h1>
        <p className="text-xs text-academy-muted mt-1">
          Restore accidentally removed accounts or permanently purge records
        </p>
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={<Trash2 className="w-5 h-5" />}
          title="No deleted users"
          description="Soft-deleted staff, trainers, and students appear here for recovery."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                  <th className="py-3 pr-4 font-medium">User</th>
                  <th className="py-3 pr-4 font-medium">Scope</th>
                  <th className="py-3 pr-4 font-medium">Deleted By</th>
                  <th className="py-3 pr-4 font-medium">Deleted At (IST)</th>
                  <th className="py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.03]">
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={u.name} photoUrl={u.photoUrl} size="sm" />
                        <div>
                          <p className="font-medium text-academy-text">{u.displayName}</p>
                          <p className="text-xs text-academy-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex flex-wrap gap-1">
                        <StatusPill label={u.role} variant="grey" />
                        {u.studentBatch && <StatusPill label={u.studentBatch} variant="purple" />}
                        {u.tracks.map((tr) => (
                          <StatusPill key={tr} label={tr} variant="purple" />
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-academy-muted whitespace-nowrap">
                      {u.deletedByLabel}
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-academy-muted whitespace-nowrap">
                      {u.deletedAtIst || '—'}
                    </td>
                    <td className="py-3.5 text-right whitespace-nowrap space-x-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        withArrow={false}
                        disabled={restoreMutation.isPending}
                        onClick={() => restoreMutation.mutate(u.id)}
                      >
                        <RotateCcw className="w-3.5 h-3.5 mr-1 inline" />
                        Restore
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        withArrow={false}
                        onClick={() => {
                          setPermTarget(u);
                          setTypedConfirm('');
                        }}
                      >
                        Delete permanently
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={Boolean(permTarget)}
        onClose={() => setPermTarget(null)}
        title={<span className="text-red-400">Permanent deletion</span>}
        size="sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (permTarget && (typedConfirm.trim() === permTarget.name || typedConfirm.trim() === 'DELETE')) {
            permanentMutation.mutate(permTarget.id);
          }
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setPermTarget(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              size="md"
              withArrow={false}
              disabled={
                !permTarget ||
                permanentMutation.isPending ||
                (typedConfirm.trim() !== 'DELETE' && typedConfirm.trim() !== permTarget.name)
              }
              className="w-full sm:w-auto"
            >
              {permanentMutation.isPending ? 'Purging...' : 'Delete permanently'}
            </Button>
          </>
        }
      >
        {permTarget && (
          <>
            <p className="text-xs text-academy-muted leading-relaxed">
              This permanently erases <span className="font-bold text-academy-text">{permTarget.displayName}</span>{' '}
              and cannot be undone. Type <code className="text-red-300 font-bold">DELETE</code> or{' '}
              <code className="text-red-300 font-bold">{permTarget.name}</code> to confirm.
            </p>
            <input
              type="text"
              required
              value={typedConfirm}
              onChange={(e) => setTypedConfirm(e.target.value)}
              placeholder={`Type DELETE or ${permTarget.name}`}
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </>
        )}
      </Modal>
    </div>
  );
}


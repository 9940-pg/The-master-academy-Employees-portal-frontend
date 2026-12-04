import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { formatRelativeTime } from '../lib/time';
import { useAuth } from '../context/AuthContext';
import { StatusPill } from '../components/StatusPill';
import { Button } from '../components/Button';
import { Select } from '../components/Select';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

const TYPE_GROUPS: Array<{ value: string; label: string; types?: string[] }> = [
  { value: 'all', label: 'All notification types' },
  {
    value: 'classes',
    label: 'Classes & Reminders',
    types: [
      'CLASS_SCHEDULED',
      'CLASS_CANCELLED',
      'CLASS_RESCHEDULED',
      'CLASS_REMINDER_30MIN',
      'CLASS_REMINDER_5MIN',
      'CLASS_REMINDER_START',
    ],
  },
  {
    value: 'sessions',
    label: 'Sessions',
    types: ['SESSION_ADDED', 'SESSION_EDITED', 'SESSION_VERIFIED'],
  },
  {
    value: 'students',
    label: 'Students',
    types: ['STUDENT_ADDED', 'STUDENT_IMPORTED', 'STUDENT_UPDATED', 'STUDENT_DELETED', 'STUDENT_RESTORED'],
  },
  {
    value: 'employees',
    label: 'Employees & Trainers',
    types: ['EMPLOYEE_ADDED', 'EMPLOYEE_UPDATED', 'EMPLOYEE_DELETED', 'EMPLOYEE_RESTORED'],
  },
  {
    value: 'notices',
    label: 'Notices & Materials',
    types: ['NOTICE_POSTED', 'NOTICE_EDITED', 'MATERIAL_UPLOADED'],
  },
  {
    value: 'batches',
    label: 'Batches',
    types: ['BATCH_CREATED', 'BATCH_UPDATED', 'BATCH_DELETED'],
  },
  {
    value: 'system',
    label: 'Settings & Profile',
    types: ['PROFILE_COMPLETED', 'SETTINGS_UPDATED', 'PORTAL_SETTINGS_UPDATED', 'SYSTEM'],
  },
];

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { broadcastSync } = useAuth();
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [groupFilter, setGroupFilter] = useState('all');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ unreadCount: number }>(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: (res) => {
      if (typeof res?.unreadCount === 'number') {
        queryClient.setQueryData(['unread-count'], { unreadCount: res.unreadCount });
      }
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      broadcastSync('notifications:changed', { unreadCount: res?.unreadCount });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ unreadCount: number }>('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.setQueryData(['unread-count'], { unreadCount: 0 });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      broadcastSync('notifications:changed', { unreadCount: 0 });
    },
  });

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load notifications." onRetry={() => refetch()} />;

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;
  const activeGroup = TYPE_GROUPS.find((g) => g.value === groupFilter);

  const visible = notifications.filter((n) => {
    if (tab === 'unread' && n.readAt) return false;
    if (activeGroup?.types && !activeGroup.types.includes(n.type)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            Notifications
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            Real-time bell alerts, unread counts, and email reminders in IST.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-52">
            <Select
              ariaLabel="Filter notifications by type"
              value={groupFilter}
              onValueChange={setGroupFilter}
              options={TYPE_GROUPS.map((g) => ({ value: g.value, label: g.label }))}
            />
          </div>

          <div className="inline-flex items-center rounded-full bg-academy-sidebar border border-academy-border p-1 text-xs">
            <button
              type="button"
              onClick={() => setTab('all')}
              className={`rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${
                tab === 'all' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('unread')}
              className={`rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${
                tab === 'unread' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              disabled={markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              Mark all as read
            </Button>
          )}
        </div>
      </div>

      <div className="academy-card p-6 space-y-4">
        {visible.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-5 h-5" />}
            title={tab === 'unread' ? 'No unread alerts' : 'No matching notifications'}
            description="You are caught up on updates for your role and track."
          />
        ) : (
          <div className="divide-y divide-academy-border/40">
            {visible.map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-3 py-3 hover:bg-white/[0.02] px-2 -mx-2 rounded-xl transition-colors"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (!n.readAt) markReadMutation.mutate(n.id);
                    if (n.link) navigate(n.link);
                  }}
                  className="text-left flex-1 min-w-0"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {!n.readAt && <StatusPill label="New" variant="purple" />}
                    <span className="text-xs font-semibold text-academy-accent">{n.title}</span>
                    <span className="text-sm text-academy-text font-medium">{n.message}</span>
                  </div>
                  <p className="text-xs text-academy-muted mt-1">{formatRelativeTime(n.createdAt)}</p>
                </button>

                {!n.readAt && (
                  <button
                    type="button"
                    onClick={() => markReadMutation.mutate(n.id)}
                    title="Mark as read"
                    aria-label="Mark notification as read"
                    className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1.5 rounded-lg text-academy-muted hover:text-academy-accent hover:bg-white/5 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

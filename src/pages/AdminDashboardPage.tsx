import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarCheck, CalendarPlus, Layers, UserCheck, Users } from 'lucide-react';
import { apiFetch, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatCancellationSummary } from '../lib/time';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { Button } from '../components/Button';
import { ErrorState, PageSkeleton } from '../components/StateViews';
import { Select } from '../components/Select';
import { Card, CardHeader, StatCard } from '../components/Card';
import { TimeChip } from '../components/TimeChip';
import { JoinClassButton } from '../components/JoinClassButton';
import { UserAvatar } from '../components/UserAvatar';
import { OnboardingGuide } from '../components/OnboardingGuide';
import { ActivityTimeline, AnimatedNumber, MiniSparkline } from '../components/PremiumWidgets';

interface AdminDashboardResponse {
  todayIstFull: string;
  tracks: Array<{ id: string; name: string }>;
  stats: {
    activeTrainers: number;
    activeBatches: number;
    activeStudents?: number;
    sessionsThisWeek: number;
    studentsPresentThisWeek: number;
    prevSessionsThisWeek?: number;
    prevStudentsPresentThisWeek?: number;
    sessionsDeltaPct?: number | null;
    studentsDeltaPct?: number | null;
  };
  weeklyChart: Array<{ day: string; dateStr: string; studentsPresent: number }>;
  recentSessions: Array<{
    id: string;
    trainerName: string;
    batchName: string;
    courseShortName: string;
    shortDateIst: string;
    studentsPresent: number;
    status: string;
  }>;
  todaysClasses: Array<{
    scheduledClassId?: string;
    batchId: string;
    batchName: string;
    courseTitle: string;
    courseShortName: string;
    trackName?: string;
    trainerName: string;
    trainerLabel?: string;
    trainerPhotoUrl?: string | null;
    provider: 'ZOOM' | 'INTERNAL';
    classLink?: string | null;
    hasLink: boolean;
    studentsCount?: number;
    status?: string;
    cancelReason?: string | null;
    cancelledAt?: string | null;
    cancelledAtIst?: string | null;
    cancelledByLabel?: string | null;
    startTime?: string;
    endTime?: string;
    startsAtUtc?: string;
    endsAtUtc?: string;
    timeRangeIst: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    createdAt: string;
  }>;
  recentActivity?: Array<{
    id: string;
    action: string;
    entity: string;
    actorLabel: string;
    timeIst: string;
  }>;
  unreadCount: number;
  hasDemoData: boolean;
}

function formatWeekDelta(
  curr: number,
  prev?: number,
  pct?: number | null,
): { text: string; tone: 'positive' | 'negative' | 'neutral' } {
  if (typeof prev !== 'number') {
    return { text: 'Current week (IST)', tone: 'neutral' };
  }
  const diff = curr - prev;
  if (pct !== null && pct !== undefined) {
    const sign = pct > 0 ? '+' : '';
    return {
      text: `${sign}${pct}% vs last week (${prev})`,
      tone: pct > 0 ? 'positive' : pct < 0 ? 'negative' : 'neutral',
    };
  }
  return {
    text: `${diff > 0 ? '+' : ''}${diff} vs last week`,
    tone: diff > 0 ? 'positive' : 'neutral',
  };
}

export function AdminDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [trackId, setTrackId] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-dashboard', rangeDays, trackId],
    queryFn: () =>
      apiFetch<AdminDashboardResponse>(
        `/dashboard/admin?days=${rangeDays}${trackId ? `&trackId=${encodeURIComponent(trackId)}` : ''}`,
      ),
  });

  if (isLoading) return <PageSkeleton cards={4} />;
  if (isError || !data) {
    return <ErrorState message="Failed to load Admin Dashboard." onRetry={() => refetch()} />;
  }

  const sessDelta = formatWeekDelta(
    data.stats.sessionsThisWeek,
    data.stats.prevSessionsThisWeek,
    data.stats.sessionsDeltaPct,
  );
  const studDelta = formatWeekDelta(
    data.stats.studentsPresentThisWeek,
    data.stats.prevStudentsPresentThisWeek,
    data.stats.studentsDeltaPct,
  );

  const statCards = [
    {
      label: 'Active trainers',
      value: data.stats.activeTrainers,
      to: '/trainers',
      icon: <Users className="w-5 h-5" />,
      deltaText: `${data.todaysClasses.length} teaching today`,
      deltaTone: 'neutral' as const,
    },
    {
      label: 'Active batches',
      value: data.stats.activeBatches,
      to: '/batches',
      icon: <Layers className="w-5 h-5" />,
      deltaText: 'Scheduled in IST',
      deltaTone: 'neutral' as const,
    },
    {
      label: 'Sessions this week',
      value: data.stats.sessionsThisWeek,
      to: '/sessions',
      icon: <CalendarCheck className="w-5 h-5" />,
      deltaText: sessDelta.text,
      deltaTone: sessDelta.tone,
    },
    {
      label: 'Students present (week)',
      value: data.stats.studentsPresentThisWeek,
      to: '/sessions',
      icon: <UserCheck className="w-5 h-5" />,
      deltaText: studDelta.text,
      deltaTone: studDelta.tone,
    },
  ];

  const liveClasses = data.todaysClasses.filter((c) => {
    if (c.status === 'CANCELLED' || !c.startsAtUtc || !c.endsAtUtc) return false;
    return nowMs >= new Date(c.startsAtUtc).getTime() && nowMs <= new Date(c.endsAtUtc).getTime();
  });
  const attendanceTrend = data.weeklyChart.map((w) => w.studentsPresent);

  return (
    <div className="space-y-6">
      <OnboardingGuide />

      {liveClasses.length > 0 && (
        <div className="academy-card p-3.5 sm:px-5 border-emerald-500/40 bg-emerald-500/[0.06] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="font-bold text-emerald-300 uppercase tracking-wider">Live now</span>
            <span className="text-academy-text font-medium">
              {liveClasses.map((lc) => `${lc.batchName} (${lc.trainerLabel || lc.trainerName})`).join(' · ')}
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            withArrow={false}
            onClick={() => navigate(`/batches/${liveClasses[0].batchId}`)}
          >
            View batch
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight leading-tight">
            {isAdmin ? 'Admin Dashboard' : 'Operations Overview'}
          </h1>
          <p className="text-xs text-academy-muted mt-1">{data.todayIstFull} · All times IST</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {data.tracks && data.tracks.length > 0 && (
            <div className="w-44">
              <Select
                ariaLabel="Filter by track"
                value={trackId}
                onValueChange={setTrackId}
                placeholder="All tracks"
                options={[
                  { value: '', label: 'All tracks' },
                  ...data.tracks.map((tr) => ({ value: tr.id, label: tr.name })),
                ]}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => navigate('/notifications')}
            className="rounded-full bg-academy-pill-purpleBg border border-academy-border px-4 min-h-[44px] sm:min-h-0 sm:h-9 text-xs font-semibold text-academy-accent hover:border-academy-primary transition-colors"
          >
            {data.unreadCount} new notifications
          </button>
          {isAdmin && (
            <Button type="button" onClick={() => navigate('/add-employee')}>
              Add Employee
            </Button>
          )}
        </div>
      </div>

      {/* 4 Clickable Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {statCards.map((card, idx) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={<AnimatedNumber value={Number(card.value) || 0} />}
            icon={card.icon}
            deltaText={card.deltaText}
            deltaTone={card.deltaTone}
            sparkline={
              idx === 3 && attendanceTrend.length > 1 ? (
                <MiniSparkline values={attendanceTrend} />
              ) : undefined
            }
            onClick={() => navigate(card.to)}
          />
        ))}
      </div>

      {/* Quick Actions Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        {isAdmin && (
          <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/batches')}>
            Create Batch
          </Button>
        )}
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/schedule')}>
          View Schedule
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/sessions')}>
          {isAdmin ? 'Verify Sessions' : 'View Sessions'}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/curriculum')}>
          {isAdmin ? 'Edit Curriculum' : 'View Curriculum'}
        </Button>
        {isAdmin && (
          <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/activity')}>
            Activity Log
          </Button>
        )}
      </div>

      {/* Attendance Bar Chart with Date-Range Selector */}
      <Card>
        <CardHeader
          title={
            rangeDays === 7
              ? 'Students present this week'
              : `Students present (last ${rangeDays} days)`
          }
          rightElement={
            <div className="w-40">
              <Select
                ariaLabel="Chart date range"
                value={String(rangeDays)}
                onValueChange={(v) => setRangeDays(Number(v) as 7 | 14 | 30)}
                options={[
                  { value: '7', label: 'Last 7 days' },
                  { value: '14', label: 'Last 14 days' },
                  { value: '30', label: 'Last 30 days' },
                ]}
              />
            </div>
          }
        />

        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.weeklyChart} margin={{ top: 6, right: 4, left: 4, bottom: 0 }}>
              <defs>
                <linearGradient id="purpleBarGradient" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#8749df" />
                  <stop offset="100%" stopColor="#a542d7" />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#a49ec0', fontSize: 11 }}
              />
              <YAxis hide />
              <Tooltip
                cursor={{ fill: 'rgba(139, 92, 246, 0.08)' }}
                contentStyle={{
                  backgroundColor: '#151126',
                  borderColor: '#2a2347',
                  borderRadius: '12px',
                  color: '#f3f0ff',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="studentsPresent"
                name="Students present"
                fill="url(#purpleBarGradient)"
                radius={[10, 10, 8, 8]}
                minPointSize={8}
                maxBarSize={140}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Bottom 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Recent Sessions Table */}
        <Card className="lg:col-span-8">
          <CardHeader
            title="Recent sessions"
            actionLabel="View all"
            actionTo="/sessions"
          />

          {data.recentSessions.length === 0 ? (
            <p className="text-sm text-academy-muted py-6">No sessions logged yet.</p>
          ) : (
            <>
            <div className="md:hidden space-y-2.5">
              {data.recentSessions.slice(0, 4).map((s) => {
                const pill = statusToPill(s.status);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => navigate(`/sessions?highlight=${s.id}`)}
                    className="w-full min-h-[44px] text-left rounded-xl border border-academy-border/60 bg-academy-bg/60 p-3 flex items-center justify-between gap-2.5 text-xs hover:border-academy-primary/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-academy-text truncate">{s.trainerName} · {s.courseShortName}</p>
                      <p className="text-academy-muted truncate">{s.shortDateIst} · {s.studentsPresent} present</p>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </button>
                );
              })}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                    <th className="py-3 pr-4 font-medium">Trainer</th>
                    <th className="py-3 pr-4 font-medium">Batch</th>
                    <th className="py-3 pr-4 font-medium">Date</th>
                    <th className="py-3 pr-4 font-medium">Present</th>
                    <th className="py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-academy-border/40 text-sm">
                  {data.recentSessions.slice(0, 4).map((s) => {
                    const pill = statusToPill(s.status);
                    return (
                      <tr
                        key={s.id}
                        onClick={() => navigate(`/sessions?highlight=${s.id}`)}
                        className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 pr-4 font-medium text-academy-text whitespace-nowrap">
                          {s.trainerName}
                        </td>
                        <td className="py-3.5 pr-4 text-academy-text/90 whitespace-nowrap">
                          {s.courseShortName}
                        </td>
                        <td className="py-3.5 pr-4 text-academy-muted whitespace-nowrap">
                          {s.shortDateIst}
                        </td>
                        <td className="py-3.5 pr-4 text-academy-text whitespace-nowrap">
                          {s.studentsPresent}
                        </td>
                        <td className="py-3.5 whitespace-nowrap">
                          <StatusPill label={pill.label} variant={pill.variant} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </Card>

        {/* Right Stack: Today's Classes + Notifications */}
        <div className="lg:col-span-4 space-y-6">
          <Card>
            <CardHeader
              title="Today's classes"
              subtitle={`${data.todaysClasses.length} scheduled IST`}
              actionLabel="View all"
              actionTo="/schedule"
            />
            {data.todaysClasses.length === 0 ? (
              <p className="text-xs text-academy-muted">No classes scheduled for today (IST).</p>
            ) : (
              <div className="space-y-3.5">
                {data.todaysClasses.slice(0, 3).map((c) => {
                  const isCancelled = c.status === 'CANCELLED';
                  return (
                    <div
                      key={c.scheduledClassId || c.batchId}
                      className={`rounded-xl bg-academy-bg/80 border p-3.5 space-y-3 ${
                        isCancelled ? 'border-red-500/35 opacity-80' : 'border-academy-border/80'
                      }`}
                    >
                      <div
                        onClick={() => navigate(`/batches/${c.batchId}`)}
                        className="cursor-pointer space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs font-bold text-academy-text truncate hover:text-academy-accent ${
                              isCancelled ? 'line-through text-academy-muted' : ''
                            }`}
                          >
                            {c.batchName}
                          </span>
                          <span className="text-[11px] text-academy-muted shrink-0">
                            {c.trackName || c.courseShortName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <TimeChip
                            compact
                            startTime={c.startTime}
                            endTime={c.endTime}
                            startsAtUtc={c.startsAtUtc}
                            endsAtUtc={c.endsAtUtc}
                            label={`${c.timeRangeIst} IST`}
                          />
                          <a
                            href={getApiUrl(c.scheduledClassId ? `/schedule/${c.scheduledClassId}/ics` : `/batches/${c.batchId}/ics`)}
                            onClick={(e) => e.stopPropagation()}
                            title="Add to calendar (.ics)"
                            className="inline-flex items-center gap-1 text-[11px] text-academy-muted hover:text-academy-accent"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                            .ics
                          </a>
                        </div>
                        <div className="flex items-center gap-2 pt-0.5">
                          <UserAvatar
                            name={c.trainerName}
                            photoUrl={c.trainerPhotoUrl}
                            size="sm"
                          />
                          <span className="text-xs text-academy-muted truncate">
                            {c.trainerLabel || c.trainerName}
                          </span>
                        </div>
                        {isCancelled && (c.cancelReason || c.cancelledByLabel || c.cancelledAt) && (
                          <p className="text-[11px] text-red-300">
                            {formatCancellationSummary({
                              cancelReason: c.cancelReason,
                              cancelledByLabel: c.cancelledByLabel,
                              cancelledAt: c.cancelledAt,
                              cancelledAtIst: c.cancelledAtIst,
                              timeFormat: user?.settings?.timeFormat,
                              prefix: 'Reason',
                            })}
                          </p>
                        )}
                      </div>

                      <JoinClassButton
                        batchId={c.batchId}
                        classLink={c.classLink}
                        startsAtUtc={c.startsAtUtc}
                        endsAtUtc={c.endsAtUtc}
                        startTime={c.startTime}
                        endTime={c.endTime}
                        status={c.status}
                        canManageLink={isAdmin}
                        fullWidthMobile
                        className="w-full"
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Notifications"
              actionLabel="View all"
              actionTo="/notifications"
            />
            <div className="space-y-2.5">
              {data.notifications.slice(0, 2).map((n) => (
                <p key={n.id} className="text-academy-text/90 text-xs leading-relaxed">
                  {n.message}
                </p>
              ))}
              {data.hasDemoData && (
                <p className="text-xs text-academy-muted pt-1">
                  Demo data shown. Real data replaces it after build.
                </p>
              )}
            </div>
          </Card>

          {data.recentActivity && (
            <Card>
              <CardHeader
                title="Activity Feed"
                actionLabel={isAdmin ? 'Audit log' : undefined}
                actionTo={isAdmin ? '/activity' : undefined}
              />
              <ActivityTimeline items={data.recentActivity} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

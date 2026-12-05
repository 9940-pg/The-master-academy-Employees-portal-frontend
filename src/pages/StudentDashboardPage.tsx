import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Pin,
} from 'lucide-react';
import { apiFetch, getApiUrl } from '../lib/api';
import { getClassWindowStatus } from '../lib/classWindow';
import { useAuth } from '../context/AuthContext';
import { formatCancellationSummary, formatReadableDateTime } from '../lib/time';
import { Card, CardHeader } from '../components/Card';
import { JoinClassButton } from '../components/JoinClassButton';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { TimeChip } from '../components/TimeChip';
import { UserAvatar } from '../components/UserAvatar';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { OnboardingGuide } from '../components/OnboardingGuide';
import { AnimatedNumber } from '../components/PremiumWidgets';

interface StudentDashboardResponse {
  greetingName: string;
  studentsCanSeeJoinLink: boolean;
  nextClass: {
    scheduledClassId: string;
    batchId: string;
    batchName: string;
    courseTitle: string;
    courseShortName: string;
    dateIst: string;
    timeRangeIst: string;
    startTime: string;
    endTime: string;
    startsAtUtc: string;
    endsAtUtc: string;
    topicTitle: string;
    trainerLabel: string;
    trainerPhotoUrl: string | null;
    status: string;
    cancelReason: string | null;
    cancelledAt?: string | null;
    cancelledAtIst?: string | null;
    cancelledByLabel?: string | null;
    classLink: string | null;
    studentsCanSeeJoinLink: boolean;
  } | null;
  attendanceSummary: {
    trackName: string;
    batchName: string;
    sessionsCompleted: number;
    topicsCovered: number;
    totalTopics: number;
    progressPercent: number;
    attendancePercent?: number;
    certificateReady?: boolean;
    heatmapDays?: Array<{ dateKey: string; label: string; attended: boolean }>;
  } | null;
  notices: Array<{
    id: string;
    title: string;
    message: string;
    priority: string;
    pinned: boolean;
    authorLabel: string;
    createdAt: string;
    createdAtIst: string;
    editedAt: string | null;
    editedAtIst: string | null;
    isEdited?: boolean;
    isNew?: boolean;
  }>;
  recentMaterials: Array<{
    id: string;
    title: string;
    kind: 'FILE' | 'LINK';
    fileUrl: string | null;
    externalUrl: string | null;
    createdAtIst: string;
  }>;
  hasDemoData: boolean;
}

export function StudentDashboardPage() {
  const { user } = useAuth();
  const timeFormat = user?.settings?.timeFormat || '12h';
  const [nowMs, setNowMs] = useState(() => Date.now());
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['student-dashboard'],
    queryFn: () => apiFetch<StudentDashboardResponse>('/dashboard/student'),
    refetchInterval: 30_000,
  });

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (isLoading) return <PageSkeleton cards={3} />;
  if (isError || !data) {
    return <ErrorState message="Could not load your student home." onRetry={() => refetch()} />;
  }

  const nc = data.nextClass;
  const winStatus = nc
    ? getClassWindowStatus({
      classLink: nc.classLink || 'https://placeholder.local',
      startsAtUtc: nc.startsAtUtc,
      endsAtUtc: nc.endsAtUtc,
      now: nowMs,
    })
    : null;
  const pill = nc
    ? statusToPill(nc.status === 'CANCELLED' ? 'CANCELLED' : winStatus?.state || nc.status)
    : null;

  return (
    <div className="space-y-6">
      <OnboardingGuide />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold text-academy-text tracking-tight">
            Hello {data.greetingName}
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            {data.attendanceSummary
              ? `${data.attendanceSummary.trackName} · ${data.attendanceSummary.batchName}`
              : 'Welcome to The Master Academy Student Portal'}
          </p>
        </div>

        <Link
          to="/my-classes"
          className="inline-flex items-center gap-2 rounded-full bg-academy-pill-purpleBg border border-academy-border px-4 min-h-[44px] sm:min-h-0 sm:h-9 text-xs font-semibold text-academy-accent hover:border-academy-primary transition-colors self-start"
        >
          <span>View full timetable →</span>
        </Link>
      </div>

      {/* Next Class Card (View Only unless studentsCanSeeJoinLink is true) */}
      {nc ? (
        <div className="academy-hero-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <TimeChip
                startsAtUtc={nc.startsAtUtc}
                endsAtUtc={nc.endsAtUtc}
                label={`${nc.dateIst} · ${nc.timeRangeIst}`}
              />
              {pill && <StatusPill label={pill.label} variant={pill.variant} />}
              {nc.status !== 'CANCELLED' && winStatus?.countdownText && (
                <span className="inline-flex items-center gap-1 text-xs text-academy-muted">
                  <Clock className="w-3.5 h-3.5 text-academy-accent" />
                  <span>{winStatus.countdownText}</span>
                </span>
              )}
            </div>

            <h2
              className={`text-xl sm:text-2xl font-bold text-academy-text ${nc.status === 'CANCELLED' ? 'line-through opacity-70' : ''
                }`}
            >
              {nc.courseTitle} — {nc.batchName}
            </h2>

            <div className="flex flex-wrap items-center gap-3 text-xs text-academy-muted">
              <span className="inline-flex items-center gap-2">
                <UserAvatar name={nc.trainerLabel} photoUrl={nc.trainerPhotoUrl} size="sm" />
                <span className="text-academy-text/90 font-medium">{nc.trainerLabel}</span>
              </span>
              <span>· Topic: {nc.topicTitle}</span>
            </div>

            {nc.status === 'CANCELLED' && (nc.cancelReason || nc.cancelledByLabel || nc.cancelledAt) && (
              <p className="text-xs text-red-300 bg-academy-pill-redBg/60 border border-red-500/25 rounded-xl px-3 py-2 inline-block">
                {formatCancellationSummary({
                  cancelReason: nc.cancelReason,
                  cancelledByLabel: nc.cancelledByLabel,
                  cancelledAt: nc.cancelledAt,
                  cancelledAtIst: nc.cancelledAtIst,
                  timeFormat,
                  prefix: 'Cancelled reason',
                })}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <a
              href={getApiUrl(`/api/schedule/${nc.scheduledClassId}/ics`)}
              className="inline-flex items-center justify-center gap-2 h-[44px] px-4 rounded-full border border-academy-border text-xs font-semibold text-academy-text hover:border-academy-primary hover:bg-white/[0.04] transition-colors whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4 text-[#c4b5fd]" />
              <span>Add to calendar (.ics)</span>
            </a>

            {data.studentsCanSeeJoinLink && (
              <JoinClassButton
                batchId={nc.batchId}
                classLink={nc.classLink}
                startsAtUtc={nc.startsAtUtc}
                endsAtUtc={nc.endsAtUtc}
                classStatus={nc.status}
              />
            )}
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<Clock className="w-5 h-5" />}
          title="No upcoming classes scheduled"
          description="Your upcoming class schedule will appear here once assigned to an active batch."
        />
      )}

      {/* Middle Grid: Pinned Notices + Recent Study Material + Attendance Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-7">
          <CardHeader title="Pinned & latest notices" actionLabel="Notice board" actionTo="/notices" />
          {data.notices.length === 0 ? (
            <p className="text-xs text-academy-muted py-4">No notices posted yet.</p>
          ) : (
            <div className="space-y-3">
              {data.notices.map((n) => {
                const published = formatReadableDateTime(n.createdAt, timeFormat);
                const edited = n.editedAt ? formatReadableDateTime(n.editedAt, timeFormat) : null;
                return (
                  <div
                    key={n.id}
                    className="rounded-xl bg-academy-bg/80 border border-academy-border p-4 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {n.pinned && <Pin className="w-3.5 h-3.5 text-academy-accent" />}
                        <span className="text-sm font-bold text-academy-text">{n.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {n.isNew && <StatusPill label="New" variant="green" />}
                        {n.priority === 'IMPORTANT' && (
                          <StatusPill label="Important" variant="red" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-academy-muted leading-relaxed">{n.message}</p>
                    <div className="text-[11px] text-academy-muted/85 space-y-0.5 pt-1">
                      <p>
                        <span className="font-medium text-academy-text/80">{n.authorLabel}</span>
                        {published ? (
                          <span>
                            {' · '}Date: {published.dateLabel} · Time: {published.timeLabel}
                          </span>
                        ) : (
                          <span> · {n.createdAtIst}</span>
                        )}
                      </p>
                      {edited && (
                        <p className="text-amber-300/90">
                          Last Updated: Date: {edited.dateLabel} · Time: {edited.timeLabel}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader title="Cohort progress & attendance" />
            {data.attendanceSummary ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                    <span className="text-[10px] text-academy-muted uppercase">Classes held</span>
                    <p className="text-xl font-extrabold text-academy-text mt-1 tabular-nums">
                      <AnimatedNumber value={data.attendanceSummary.sessionsCompleted} />
                    </p>
                  </div>
                  <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                    <span className="text-[10px] text-academy-muted uppercase">Attendance</span>
                    <p className="text-xl font-extrabold text-academy-text mt-1 tabular-nums">
                      <AnimatedNumber value={data.attendanceSummary.attendancePercent ?? 100} />%
                    </p>
                  </div>
                  <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                    <span className="text-[10px] text-academy-muted uppercase">Syllabus</span>
                    <p className="text-xl font-extrabold text-academy-text mt-1 tabular-nums">
                      <AnimatedNumber value={data.attendanceSummary.progressPercent} />%
                    </p>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs text-academy-muted mb-1">
                    <span>Topics covered</span>
                    <span>
                      {data.attendanceSummary.topicsCovered} / {data.attendanceSummary.totalTopics}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-academy-bg overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-academy-primary to-academy-primaryEnd"
                      style={{ width: `${data.attendanceSummary.progressPercent}%` }}
                    />
                  </div>
                </div>

                {data.attendanceSummary.heatmapDays && data.attendanceSummary.heatmapDays.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[11px] font-medium text-academy-muted mb-2">
                      14-day attendance heatmap
                    </p>
                    <div className="grid grid-cols-7 gap-1.5">
                      {data.attendanceSummary.heatmapDays.map((day) => (
                        <div
                          key={day.dateKey}
                          title={`${day.label}: ${day.attended ? 'Session held' : 'No session'}`}
                          className={`h-6 rounded-md border flex items-center justify-center text-[10px] font-medium ${day.attended
                            ? 'bg-emerald-500/25 border-emerald-500/50 text-emerald-300'
                            : 'bg-academy-bg/70 border-academy-border/50 text-academy-muted/70'
                            }`}
                        >
                          {day.label.split(' ')[0]}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className={`rounded-xl border p-3 flex items-center justify-between gap-3 text-xs ${data.attendanceSummary.certificateReady
                    ? 'border-emerald-500/40 bg-emerald-500/[0.08]'
                    : 'border-academy-border bg-academy-bg/70'
                    }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Award
                      className={`w-4 h-4 shrink-0 ${data.attendanceSummary.certificateReady
                        ? 'text-emerald-300'
                        : 'text-academy-accent'
                        }`}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-academy-text truncate">
                        {data.attendanceSummary.certificateReady
                          ? 'Certificate-ready achieved'
                          : 'Certificate-ready progress'}
                      </p>
                      <p className="text-[11px] text-academy-muted">
                        Target: ≥80% attendance &amp; 100% topics
                      </p>
                    </div>
                  </div>
                  <StatusPill
                    label={data.attendanceSummary.certificateReady ? 'Ready' : 'In progress'}
                    variant={data.attendanceSummary.certificateReady ? 'green' : 'purple'}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-academy-muted">Not assigned to a batch yet.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Recent study material" actionLabel="View all" actionTo="/materials" />
            {data.recentMaterials.length === 0 ? (
              <p className="text-xs text-academy-muted">No study materials uploaded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {data.recentMaterials.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-academy-bg/80 border border-academy-border px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {m.kind === 'FILE' ? (
                        <FileText className="w-4 h-4 text-[#c4b5fd] shrink-0" />
                      ) : (
                        <BookOpen className="w-4 h-4 text-[#c4b5fd] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-academy-text truncate">{m.title}</p>
                        <p className="text-[11px] text-academy-muted">{m.createdAtIst}</p>
                      </div>
                    </div>
                    {m.kind === 'FILE' && m.fileUrl ? (
                      <a
                        href={getApiUrl(m.fileUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-academy-accent hover:text-white shrink-0"
                        title="Download material"
                      >
                        <Download className="w-4 h-4" />
                      </a>
                    ) : m.externalUrl ? (
                      <a
                        href={m.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-academy-accent hover:text-white shrink-0"
                        title="Open link"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    ) : (
                      <Bell className="w-4 h-4 text-academy-muted shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}


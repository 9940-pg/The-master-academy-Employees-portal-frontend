import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import { getClassWindowStatus } from '../lib/classWindow';
import { formatCancellationSummary } from '../lib/time';
import { AddSessionForm, BatchOption } from '../components/AddSessionForm';
import { Card, CardHeader } from '../components/Card';
import { JoinClassButton } from '../components/JoinClassButton';
import { TimeChip } from '../components/TimeChip';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { ErrorState, PageSkeleton } from '../components/StateViews';
import { OnboardingGuide } from '../components/OnboardingGuide';
import { ProfileRing } from '../components/PremiumWidgets';

interface TrainerDashboardResponse {
  todayIst: string;
  profileCompletion: number;
  primaryCourseShortName: string | null;
  heroClass: {
    batchId: string;
    batchName: string;
    courseTitle: string;
    courseShortName: string;
    dateIst: string;
    timeRangeIst: string;
    startTime?: string;
    endTime?: string;
    topicTitle: string;
    provider: 'ZOOM' | 'INTERNAL';
    classLink: string | null;
    status?: string;
    cancelReason?: string | null;
    cancelledAt?: string | null;
    cancelledAtIst?: string | null;
    cancelledByLabel?: string | null;
    joinWindow: {
      joinEnabled: boolean;
      activatesAtUtc?: string;
      startsAtUtc?: string;
      endsAtUtc?: string;
    };
  } | null;
  curriculumProgress: {
    batchId: string;
    batchName: string;
    courseTitle: string;
    covered: number;
    total: number;
    percent: number;
    moduleNames: string[];
    nextTopics: string[];
  } | null;
  myBatches: BatchOption[];
}

export function TrainerDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['trainer-dashboard'],
    queryFn: () => apiFetch<TrainerDashboardResponse>('/dashboard/trainer'),
    refetchInterval: 30000,
  });

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError || !data) {
    return <ErrorState message="Failed to load your dashboard." onRetry={() => refetch()} />;
  }

  const firstName = user?.name?.split(' ')[0] || 'Trainer';
  const roleLabel = user?.role === 'MAIN_TRAINER' ? 'Main Trainer' : 'Trainer';
  const hero = data.heroClass;
  const windowStatus = hero
    ? getClassWindowStatus({
      classLink: hero.classLink,
      startsAtUtc: hero.joinWindow?.startsAtUtc,
      endsAtUtc: hero.joinWindow?.endsAtUtc,
      startTime: hero.startTime,
      endTime: hero.endTime,
      now: nowMs,
    })
    : null;
  const pillState =
    windowStatus?.state === 'ENDED'
      ? 'COMPLETED'
      : windowStatus?.state === 'STARTING_SOON'
        ? 'STARTING_SOON'
        : windowStatus?.state === 'LIVE'
          ? 'LIVE'
          : 'UPCOMING';
  const heroStatePill = statusToPill(pillState);

  const startTimeLabel = hero
    ? hero.timeRangeIst.includes('–')
      ? `${hero.timeRangeIst.split('–')[0].trim()} ${hero.timeRangeIst.includes('PM') ? 'PM' : 'AM'}`
      : '5:30 PM'
    : '5:30 PM';

  return (
    <div className="space-y-6">
      <OnboardingGuide />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight leading-tight">
            Welcome, {firstName}
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            {roleLabel}
            {data.primaryCourseShortName ? ` · ${data.primaryCourseShortName}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="self-start sm:self-auto inline-flex items-center gap-2.5 rounded-2xl bg-academy-pill-purpleBg border border-academy-border pr-4 pl-2 py-1.5 text-xs font-semibold text-academy-accent hover:border-academy-primary transition-colors"
        >
          <ProfileRing percent={data.profileCompletion} />
          <span>Profile completion</span>
        </button>
      </div>

      {/* Hero Card for Today's Class */}
      {hero ? (
        <div className="academy-hero-card p-6 sm:p-7 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <TimeChip
                startsAtUtc={hero.joinWindow?.startsAtUtc}
                endsAtUtc={hero.joinWindow?.endsAtUtc}
                startTime={hero.startTime}
                endTime={hero.endTime}
                label={`Today · ${hero.dateIst} · ${hero.timeRangeIst}`}
              />
              <StatusPill label={heroStatePill.label} variant={heroStatePill.variant} />
              {windowStatus?.countdownText && (
                <span className="inline-flex items-center gap-1 text-xs text-academy-muted">
                  <Clock className="w-3.5 h-3.5 text-academy-accent" />
                  {windowStatus.countdownText}
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-academy-text mt-3">
              <Link to={`/batches/${hero.batchId}`} className="hover:text-academy-accent transition-colors">
                {hero.courseTitle} – {hero.batchName}
              </Link>
            </h2>
            <p className="text-xs sm:text-sm text-academy-muted mt-1.5">
              Topic: {hero.topicTitle} ·{' '}
              {hero.provider === 'ZOOM' ? 'Live on Zoom' : 'In-house Classroom'}
            </p>
            {hero.status === 'CANCELLED' &&
              (hero.cancelReason || hero.cancelledByLabel || hero.cancelledAt) && (
                <p className="text-xs text-red-300 mt-2">
                  {formatCancellationSummary({
                    cancelReason: hero.cancelReason,
                    cancelledByLabel: hero.cancelledByLabel,
                    cancelledAt: hero.cancelledAt,
                    cancelledAtIst: hero.cancelledAtIst,
                    timeFormat: user?.settings?.timeFormat,
                  })}
                </p>
              )}
          </div>

          <div className="shrink-0 w-full md:w-auto">
            <JoinClassButton
              batchId={hero.batchId}
              classLink={hero.classLink}
              startsAtUtc={hero.joinWindow?.startsAtUtc}
              endsAtUtc={hero.joinWindow?.endsAtUtc}
              startTime={hero.startTime}
              endTime={hero.endTime}
            />
          </div>
        </div>
      ) : (
        <Card>
          <h2 className="text-lg font-bold text-academy-text">No class scheduled today</h2>
          <p className="text-sm text-academy-muted mt-1">
            Your assigned classes will appear here once an admin assigns an active batch.
          </p>
        </Card>
      )}

      {/* Main Grid: Add Session + Curriculum Progress & Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <AddSessionForm batches={data.myBatches} compact />
        </div>

        <div className="lg:col-span-5 space-y-6">
          <Card>
            <CardHeader
              title="Curriculum progress"
              actionLabel="View syllabus"
              actionTo="/curriculum"
            />
            {data.curriculumProgress ? (
              <>
                <p className="text-xs text-academy-muted">
                  {data.curriculumProgress.covered} of {data.curriculumProgress.total} topics
                  complete · {data.curriculumProgress.percent}%
                </p>
                <div className="mt-3 h-2 w-full rounded-full bg-academy-bg overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-academy-primary to-academy-primaryEnd transition-all duration-300"
                    style={{ width: `${data.curriculumProgress.percent}%` }}
                  />
                </div>
                <div className="mt-4 space-y-2.5">
                  {(data.curriculumProgress.moduleNames.length > 0
                    ? data.curriculumProgress.moduleNames
                    : data.curriculumProgress.nextTopics
                  ).map((item) => (
                    <p key={item} className="text-sm text-academy-text/90">
                      {item}
                    </p>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-academy-muted mt-2">
                No curriculum progress available yet.
              </p>
            )}
          </Card>

          <Card>
            <CardHeader title="Reminders" />
            <p className="text-xs sm:text-[13px] text-academy-muted leading-relaxed">
              5 min before: &ldquo;Class starts at {startTimeLabel} IST&rdquo; with join link and
              topic details.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

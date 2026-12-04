import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Ban, Clock, Plus } from 'lucide-react';
import { getClassWindowStatus } from '../lib/classWindow';
import { useAuth } from '../context/AuthContext';

interface JoinClassButtonProps {
  batchId?: string;
  classLink?: string | null;
  startsAtUtc?: string | Date | null;
  endsAtUtc?: string | Date | null;
  startTime?: string | null;
  endTime?: string | null;
  classStatus?: string | null;
  status?: string | null;
  canManageLink?: boolean;
  fullWidthMobile?: boolean;
  className?: string;
}

export function JoinClassButton({
  batchId,
  classLink,
  startsAtUtc,
  endsAtUtc,
  startTime,
  endTime,
  classStatus,
  status: statusProp,
  canManageLink,
  fullWidthMobile = true,
  className = '',
}: JoinClassButtonProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const effectiveCanManage = canManageLink ?? isAdmin;
  const effectiveClassStatus = classStatus ?? statusProp;
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const widthClass = fullWidthMobile
    ? 'w-full sm:w-auto sm:min-w-[176px]'
    : 'min-w-[176px]';

  if (effectiveClassStatus === 'CANCELLED') {
    return (
      <button
        type="button"
        disabled
        title="This class has been cancelled"
        className={`inline-flex items-center justify-center gap-2 h-[44px] px-5 rounded-full border border-red-500/30 bg-academy-pill-redBg/70 text-xs font-semibold text-academy-pill-redText cursor-not-allowed whitespace-nowrap ${widthClass} ${className}`}
      >
        <Ban className="w-3.5 h-3.5 shrink-0" />
        <span>Class cancelled</span>
      </button>
    );
  }

  const status = getClassWindowStatus({
    classLink,
    startsAtUtc,
    endsAtUtc,
    startTime,
    endTime,
    now: nowMs,
  });

  if (status.state === 'NO_LINK' && effectiveCanManage && isAdmin && batchId) {
    return (
      <Link
        to={`/batches/${batchId}?editLink=1`}
        className={`inline-flex items-center justify-center gap-2 h-[44px] px-5 rounded-full border border-academy-border bg-academy-pill-purpleBg/60 text-xs font-semibold text-academy-accent hover:border-academy-primary hover:bg-academy-pill-purpleBg transition-all ${widthClass} ${className}`}
        title="Add a meeting link to this batch"
      >
        <Plus className="w-3.5 h-3.5 shrink-0" />
        <span>Add link</span>
      </Link>
    );
  }

  if (status.canJoin && classLink) {
    return (
      <a
        href={classLink}
        target="_blank"
        rel="noopener noreferrer"
        title={status.tooltip}
        className={`group inline-flex items-center justify-center gap-2.5 h-[44px] px-5 rounded-full academy-btn-primary text-xs sm:text-sm font-semibold whitespace-nowrap ${widthClass} ${className}`}
      >
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              status.state === 'LIVE' ? 'bg-emerald-300' : 'bg-amber-300'
            }`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              status.state === 'LIVE' ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
        </span>
        <span>{status.label}</span>
        <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-[3px]" />
      </a>
    );
  }

  return (
    <button
      type="button"
      disabled
      title={status.tooltip}
      className={`inline-flex items-center justify-center gap-2 h-[44px] px-5 rounded-full border border-academy-border bg-academy-pill-greyBg/80 text-xs font-semibold text-academy-pill-greyText cursor-not-allowed whitespace-nowrap ${widthClass} ${className}`}
    >
      {status.state === 'UPCOMING' && <Clock className="w-3.5 h-3.5 shrink-0" />}
      <span className="truncate">{status.label}</span>
    </button>
  );
}

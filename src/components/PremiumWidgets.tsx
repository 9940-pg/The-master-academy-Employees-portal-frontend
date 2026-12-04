import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { UserAvatar } from './UserAvatar';

export function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(value);
      return;
    }
    const start = 0;
    const duration = 380;
    const startTs = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + (value - start) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span>{display.toLocaleString()}</span>;
}

export function MiniSparkline({ values }: { values: number[] }) {
  if (!values || values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values, min + 1);
  const w = 72;
  const h = 24;
  const pts = values
    .map((v, idx) => {
      const x = (idx / (values.length - 1)) * w;
      const y = h - ((v - min) / (max - min)) * (h - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="opacity-85">
      <polyline
        fill="none"
        stroke="#a855f7"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function ProfileRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative inline-flex items-center justify-center w-11 h-11 shrink-0">
      <svg className="w-11 h-11 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="var(--tma-border)"
          strokeWidth="3.5"
        />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke="#8b5cf6"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-[10px] font-bold text-academy-text">{clamped}%</span>
    </div>
  );
}

export function AvatarGroup({
  people,
  max = 4,
}: {
  people: Array<{ name: string; photoUrl?: string | null }>;
  max?: number;
}) {
  const visible = people.slice(0, max);
  const overflow = people.length - visible.length;
  return (
    <div className="flex items-center -space-x-2">
      {visible.map((p, idx) => (
        <div key={`${p.name}-${idx}`} className="ring-2 ring-academy-cardTop rounded-full">
          <UserAvatar name={p.name} photoUrl={p.photoUrl} size="xs" />
        </div>
      ))}
      {overflow > 0 && (
        <span className="w-6 h-6 rounded-full bg-academy-pill-purpleBg border border-academy-border text-[10px] font-bold text-academy-accent flex items-center justify-center ring-2 ring-academy-cardTop">
          +{overflow}
        </span>
      )}
    </div>
  );
}

export function ActivityTimeline({
  items,
}: {
  items: Array<{
    id: string;
    action: string;
    entity: string;
    actorLabel: string;
    timeIst: string;
  }>;
}) {
  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <p className="text-xs text-academy-muted">No recent activity logged yet.</p>
      ) : (
        items.map((item) => (
          <div key={item.id} className="flex items-start gap-2.5 text-xs">
            <span className="mt-1 w-2 h-2 rounded-full bg-academy-violet shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-academy-text font-medium truncate">
                {item.actorLabel}{' '}
                <span className="text-academy-muted font-normal">
                  · {item.action.toLowerCase().replace(/_/g, ' ')} ({item.entity})
                </span>
              </p>
              <p className="text-[11px] text-academy-muted flex items-center gap-1 mt-0.5">
                <Activity className="w-3 h-3 text-academy-accent" />
                {item.timeIst} IST
              </p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}


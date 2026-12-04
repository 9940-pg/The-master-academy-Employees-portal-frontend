import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, Compass, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function OnboardingGuide() {
  const { user } = useAuth();
  const storageKey = `tma_onboarding_dismissed_${user?.id || 'anon'}`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === 'true';
    } catch {
      return false;
    }
  });
  const [tourStep, setTourStep] = useState(0);

  if (!user || dismissed) return null;

  const isAdmin = user.role === 'ADMIN';
  const isStudent = user.role === 'STUDENT';
  const isTrainer = user.role === 'TRAINER' || user.role === 'MAIN_TRAINER';

  const steps = isAdmin
    ? [
        { label: 'Upload your profile photo & review details', done: Boolean(user.photoUrl), to: '/profile' },
        { label: 'Check academy portal controls (parallel classes & student links)', done: false, to: '/settings' },
        { label: 'Review class schedule & add next IST sessions', done: false, to: '/schedule' },
      ]
    : isStudent
      ? [
          { label: 'Upload a square profile photo', done: Boolean(user.photoUrl), to: '/profile' },
          { label: 'Check your upcoming classes & add .ics calendar', done: false, to: '/my-classes' },
          { label: 'Review pinned notices & study material', done: false, to: '/notices' },
        ]
      : isTrainer
        ? [
            { label: 'Complete trainer profile & short bio (100%)', done: user.profileCompletion >= 100, to: '/profile' },
            { label: 'Check your IST classes & track students', done: false, to: '/schedule' },
            { label: 'Submit session attendance within 48h after class', done: false, to: '/add-session' },
          ]
        : [
            { label: 'Complete your staff profile', done: Boolean(user.photoUrl), to: '/profile' },
            { label: 'Browse trainers & student roster', done: false, to: '/students' },
            { label: 'Inspect academy IST schedule & notices', done: false, to: '/schedule' },
          ];

  const tourTips = [
    'Press Ctrl+K (or Cmd+K) anywhere to launch the Command Palette for instant navigation and actions.',
    'Press "/" to open Global Search filtered strictly by your role and track access.',
    'Switch between Dark and Light themes anytime from the top header toggle.',
  ];

  const handleDismiss = () => {
    try {
      localStorage.setItem(storageKey, 'true');
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  return (
    <div className="academy-card p-4 sm:p-5 border-academy-primary/35 mb-6 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-academy-pill-purpleBg border border-academy-border flex items-center justify-center text-academy-accent shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-academy-text">Quick Start Checklist &amp; Portal Tour</h2>
            <p className="text-xs text-academy-muted">
              Tip {tourStep + 1} of {tourTips.length}: {tourTips[tourStep]}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTourStep((s) => (s + 1) % tourTips.length)}
            className="inline-flex items-center gap-1 rounded-full border border-academy-border bg-academy-bg px-3 min-h-[44px] sm:min-h-0 sm:py-1 text-xs font-semibold text-academy-accent hover:border-academy-primary"
          >
            <Compass className="w-3 h-3" />
            Next tip
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss checklist"
            className="text-academy-muted hover:text-academy-text min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {steps.map((st) => (
          <Link
            key={st.label}
            to={st.to}
            className="flex items-center gap-2.5 min-h-[44px] rounded-xl border border-academy-border/70 bg-academy-bg/60 px-3 py-2 text-xs hover:border-academy-primary/60 transition-colors"
          >
            {st.done ? (
              <CheckCircle2 className="w-4 h-4 text-academy-pill-greenText shrink-0" />
            ) : (
              <Circle className="w-4 h-4 text-academy-muted shrink-0" />
            )}
            <span className={st.done ? 'line-through text-academy-muted' : 'text-academy-text font-medium'}>
              {st.label}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}


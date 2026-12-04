import { X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../context/ToastContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  const navigate = useNavigate();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-toast flex flex-col gap-3 w-[calc(100vw-2rem)] max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => {
            if (t.link) navigate(t.link);
            dismissToast(t.id);
          }}
          className="pointer-events-auto academy-card p-4 cursor-pointer border-academy-border hover:border-academy-primary/60 transition-colors"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {t.tag && (
                <p
                  className={`text-xs font-semibold mb-1 ${
                    t.variant === 'error'
                      ? 'text-red-400'
                      : t.variant === 'success'
                        ? 'text-academy-pill-greenText'
                        : 'text-academy-accent'
                  }`}
                >
                  {t.tag}
                </p>
              )}
              <p className="text-sm font-bold text-academy-text truncate">{t.title}</p>
              {t.message && <p className="text-xs text-academy-muted mt-0.5 line-clamp-2">{t.message}</p>}
              {t.actionLabel && t.onAction && (
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    dismissToast(t.id);
                    await t.onAction?.();
                  }}
                  className="mt-2 inline-flex items-center rounded-full border border-academy-primary/60 bg-academy-pill-purpleBg px-3 py-1 text-xs font-semibold text-academy-accent hover:bg-academy-primary/30 transition-colors"
                >
                  {t.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast(t.id);
              }}
              aria-label="Dismiss notification"
              className="text-academy-muted hover:text-academy-text min-w-[44px] min-h-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-lg shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

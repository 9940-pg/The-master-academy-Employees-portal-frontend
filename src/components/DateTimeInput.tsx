import React, { useRef } from 'react';
import { Calendar, Clock } from 'lucide-react';

interface DateTimeInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  kind: 'date' | 'time';
  error?: string;
}

export const DateTimeInput = React.forwardRef<HTMLInputElement, DateTimeInputProps>(
  ({ kind, error, className = '', ...props }, forwardedRef) => {
    const innerRef = useRef<HTMLInputElement | null>(null);

    const setRef = (node: HTMLInputElement | null) => {
      innerRef.current = node;
      if (typeof forwardedRef === 'function') forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    };

    const openPicker = () => {
      const el = innerRef.current;
      if (!el || el.disabled) return;
      el.focus({ preventScroll: true });
      try {
        (el as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
      } catch {
        // Fallback when browser blocks programmatic showPicker
      }
    };

    const Icon = kind === 'date' ? Calendar : Clock;

    return (
      <div className="w-full min-w-0">
        <div
          className={`flex items-center w-full h-[44px] bg-[#0e0b1a] rounded-[12px] pr-1 transition-colors duration-150 focus-within:ring-2 focus-within:ring-[#8b5cf6]/35 focus-within:border-[#8b5cf6] ${
            error
              ? 'border border-red-500/80'
              : 'border border-[#2a2347] hover:border-[#8b5cf6]'
          }`}
        >
          <input
            ref={setRef}
            type={kind}
            {...props}
            className={`academy-datetime-input flex-1 min-w-0 h-full bg-transparent pl-[14px] pr-1 text-sm text-[#f3f0ff] focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
          />
          <button
            type="button"
            tabIndex={-1}
            onClick={openPicker}
            aria-label={kind === 'date' ? 'Open date picker' : 'Open time picker'}
            className="min-w-[44px] min-h-[44px] w-[44px] h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 shrink-0 inline-flex items-center justify-center rounded-lg text-[#c4b5fd] hover:text-white transition-colors"
          >
            <Icon className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
      </div>
    );
  },
);
DateTimeInput.displayName = 'DateTimeInput';


import React, { useEffect, useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { OverlayProvider } from '../context/OverlayContext';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  hasUnsavedChanges?: boolean;
  closeLabel?: string;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  bodyClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-3xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
  hasUnsavedChanges = false,
  closeLabel = 'Close modal',
  onSubmit,
  bodyClassName = '',
}: ModalProps) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const scrollSnapshotRef = useRef<{ winY: number; mainY: number } | null>(null);

  useEffect(() => {
    if (open) {
      openerRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const main = document.querySelector('main');
      scrollSnapshotRef.current = {
        winY: window.scrollY,
        mainY: main ? main.scrollTop : 0,
      };
    } else if (scrollSnapshotRef.current) {
      const snap = scrollSnapshotRef.current;
      scrollSnapshotRef.current = null;
      requestAnimationFrame(() => {
        const main = document.querySelector('main');
        if (Math.abs(window.scrollY - snap.winY) > 1) window.scrollTo(0, snap.winY);
        if (main && Math.abs(main.scrollTop - snap.mainY) > 1) main.scrollTop = snap.mainY;
      });
    }
  }, [open]);

  const headerAndBody = (
    <>
      <div className="shrink-0 flex items-start justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-academy-border/60">
        <div className="min-w-0">
          <DialogPrimitive.Title className="text-lg font-bold text-academy-text leading-snug">
            {title}
          </DialogPrimitive.Title>
          {description ? (
            <DialogPrimitive.Description className="text-xs text-academy-muted mt-1 leading-relaxed">
              {description}
            </DialogPrimitive.Description>
          ) : (
            <DialogPrimitive.Description className="sr-only">
              Dialog content
            </DialogPrimitive.Description>
          )}
        </div>
        <DialogPrimitive.Close
          type="button"
          aria-label={closeLabel}
          className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 inline-flex items-center justify-center rounded-xl text-academy-muted hover:text-academy-text hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent shrink-0"
        >
          <X className="w-4 h-4" />
        </DialogPrimitive.Close>
      </div>

      <div className={`flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 ${bodyClassName}`}>
        {children}
      </div>

      {footer && (
        <div className="shrink-0 px-5 sm:px-6 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-academy-border/60 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 bg-academy-cardBottom">
          {footer}
        </div>
      )}
    </>
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-modal bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-[tmaFadeIn_150ms_ease-out]">
          <DialogPrimitive.Content
            ref={contentRef}
            aria-modal="true"
            tabIndex={-1}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              contentRef.current?.focus({ preventScroll: true });
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              openerRef.current?.focus({ preventScroll: true });
            }}
            onInteractOutside={(e) => {
              if (hasUnsavedChanges) e.preventDefault();
            }}
            onPointerDownOutside={(e) => {
              if (hasUnsavedChanges) e.preventDefault();
            }}
            className={`relative w-full ${SIZE_CLASSES[size]} max-h-[calc(100dvh-16px)] sm:max-h-[calc(100dvh-32px)] flex flex-col overflow-hidden academy-card rounded-b-none rounded-t-[22px] sm:rounded-[20px] shadow-2xl focus:outline-none animate-[tmaSheetIn_170ms_ease-out] sm:animate-[tmaModalIn_160ms_ease-out]`}
          >
            <OverlayProvider popoverZIndex={75}>
              {onSubmit ? (
                <form
                  onSubmit={onSubmit}
                  className="flex flex-col min-h-0 flex-1 overflow-hidden"
                >
                  {headerAndBody}
                </form>
              ) : (
                headerAndBody
              )}
            </OverlayProvider>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

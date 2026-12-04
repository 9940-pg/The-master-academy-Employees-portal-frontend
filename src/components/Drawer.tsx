import React, { useEffect, useRef } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { OverlayProvider } from '../context/OverlayContext';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  headerLeading?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel?: string;
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  headerLeading,
  children,
  footer,
  closeLabel = 'Close details',
}: DrawerProps) {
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

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-drawer bg-black/70 backdrop-blur-sm flex justify-end animate-[tmaFadeIn_150ms_ease-out]">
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
            className="relative w-full sm:max-w-xl h-[100dvh] bg-academy-sidebar border-l border-academy-border flex flex-col overflow-hidden shadow-2xl focus:outline-none animate-[tmaDrawerIn_180ms_ease-out]"
          >
            <OverlayProvider popoverZIndex={65}>
              <div className="shrink-0 flex items-start justify-between gap-4 px-5 sm:px-7 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-4 border-b border-academy-border/60">
                <div className="flex items-center gap-3.5 min-w-0">
                  {headerLeading}
                  <div className="min-w-0">
                    <DialogPrimitive.Title className="text-xl sm:text-2xl font-bold text-academy-text truncate">
                      {title}
                    </DialogPrimitive.Title>
                    {subtitle ? (
                      <DialogPrimitive.Description className="text-xs text-academy-muted mt-1 truncate">
                        {subtitle}
                      </DialogPrimitive.Description>
                    ) : (
                      <DialogPrimitive.Description className="sr-only">
                        Detail panel
                      </DialogPrimitive.Description>
                    )}
                  </div>
                </div>
                <DialogPrimitive.Close
                  type="button"
                  aria-label={closeLabel}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl border border-academy-border text-academy-muted hover:text-academy-text shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-academy-accent"
                >
                  <X className="w-4 h-4" />
                </DialogPrimitive.Close>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5">
                {children}
              </div>

              {footer && (
                <div className="shrink-0 px-5 sm:px-7 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-academy-border/60 bg-academy-sidebar flex justify-end gap-2.5">
                  {footer}
                </div>
              )}
            </OverlayProvider>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

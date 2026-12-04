import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  variant?: 'danger' | 'destructive' | 'default';
  requireText?: string;
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  requireText,
  isLoading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('');

  useEffect(() => {
    if (!open) setTyped('');
  }, [open]);

  const canConfirm = !requireText || typed.trim() === requireText;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      closeLabel="Close confirmation dialog"
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-academy-pill-redBg text-academy-pill-redText flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <span>{title}</span>
        </span>
      }
      footer={
        <>
          <Button type="button" variant="secondary" size="md" onClick={onCancel} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="md"
            withArrow={false}
            disabled={!canConfirm || isLoading}
            onClick={onConfirm}
            className="w-full sm:w-auto"
          >
            {isLoading ? 'Working...' : confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-academy-muted leading-relaxed">{description}</p>

      {requireText && (
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Type <span className="text-red-300 font-bold">{requireText}</span> to confirm
          </label>
          <input
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={requireText}
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>
      )}
    </Modal>
  );
}

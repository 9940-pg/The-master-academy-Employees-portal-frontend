import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, Clock } from 'lucide-react';
import { Button } from './Button';
import { DateTimeInput } from './DateTimeInput';
import { Modal } from './Modal';

export interface ConflictInfo {
  id: string;
  batchId: string;
  batchName: string;
  courseTitle: string;
  trainerLabel: string;
  dateIst: string;
  timeRangeIst: string;
}

export interface FreeSlot {
  dateInput: string;
  startTime: string;
  endTime: string;
  label: string;
}

export function ScheduleConflictModal({
  open,
  conflict,
  nearestFreeSlots,
  onPickSlot,
  onClose,
}: {
  open: boolean;
  conflict: ConflictInfo | null;
  nearestFreeSlots: FreeSlot[];
  onPickSlot: (slot: FreeSlot) => void;
  onClose: () => void;
}) {
  if (!conflict) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      closeLabel="Close conflict modal"
      title={
        <span className="inline-flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-academy-pill-redBg border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </span>
          <span>This time slot is already booked</span>
        </span>
      }
      description="Choose another free slot to avoid overlapping classes."
      footer={
        <Button type="button" variant="secondary" size="md" withArrow={false} onClick={onClose} className="w-full sm:w-auto">
          Close
        </Button>
      }
    >
      <div className="rounded-xl bg-academy-bg/90 border border-academy-border p-4 space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-academy-pill-redText">
          Holding class
        </p>
        <p className="text-sm font-bold text-academy-text">
          {conflict.courseTitle} — {conflict.batchName}
        </p>
        <p className="text-xs text-academy-muted">Trainer: {conflict.trainerLabel}</p>
        <p className="text-xs text-academy-accent flex items-center gap-1.5 pt-1">
          <Clock className="w-3.5 h-3.5" />
          <span>
            {conflict.dateIst} · {conflict.timeRangeIst}
          </span>
        </p>
      </div>

      {nearestFreeSlots.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-academy-muted">
            Nearest available slots (click to fill):
          </p>
          <div className="space-y-2">
            {nearestFreeSlots.map((slot) => (
              <button
                key={`${slot.dateInput}-${slot.startTime}`}
                type="button"
                onClick={() => {
                  onPickSlot(slot);
                  onClose();
                }}
                className="w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl bg-academy-bg border border-academy-border px-4 py-2.5 text-left text-xs font-semibold text-academy-text hover:border-academy-primary hover:bg-academy-pill-purpleBg/60 transition-colors"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Calendar className="w-3.5 h-3.5 text-[#c4b5fd] shrink-0" />
                  <span className="truncate">{slot.label}</span>
                </span>
                <span className="text-academy-accent shrink-0">Use slot →</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function CancelClassModal({
  open,
  classLabel,
  submitting,
  onConfirm,
  onClose,
}: {
  open: boolean;
  classLabel: string;
  submitting: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) setReason('');
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="Cancel scheduled class"
      hasUnsavedChanges={reason.trim().length > 0}
      onSubmit={(e) => {
        e.preventDefault();
        if (reason.trim().length >= 3) onConfirm(reason.trim());
      }}
      footer={
        <>
          <Button type="button" variant="secondary" size="md" withArrow={false} onClick={onClose} className="w-full sm:w-auto">
            Keep class
          </Button>
          <Button
            type="submit"
            variant="destructive"
            size="md"
            withArrow={false}
            disabled={submitting || reason.trim().length < 3}
            className="w-full sm:w-auto"
          >
            {submitting ? 'Cancelling...' : 'Cancel class'}
          </Button>
        </>
      }
    >
      <p className="text-xs text-academy-muted leading-relaxed">
        Cancelling <span className="text-academy-text font-semibold">{classLabel}</span> frees the
        time slot, stops reminders, and notifies the trainer and enrolled students.
      </p>
      <div>
        <label className="block text-xs font-medium text-academy-muted mb-1.5">
          Reason for cancellation <span className="text-red-400">*</span>
        </label>
        <textarea
          rows={3}
          required
          minLength={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Faculty medical leave / public holiday"
          className="w-full academy-input px-3.5 py-2.5 text-sm resize-none"
        />
      </div>
    </Modal>
  );
}

export function RescheduleClassModal({
  open,
  classLabel,
  initialDate,
  initialStartTime,
  initialEndTime,
  initialClassLink,
  submitting,
  onSubmit,
  onClose,
}: {
  open: boolean;
  classLabel: string;
  initialDate: string;
  initialStartTime: string;
  initialEndTime: string;
  initialClassLink?: string | null;
  submitting: boolean;
  onSubmit: (vals: {
    date: string;
    startTime: string;
    endTime: string;
    reason: string;
    classLink?: string | null;
  }) => void;
  onClose: () => void;
}) {
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [reason, setReason] = useState('');
  const [classLink, setClassLink] = useState(initialClassLink || '');

  useEffect(() => {
    if (open) {
      setDate(initialDate);
      setStartTime(initialStartTime);
      setEndTime(initialEndTime);
      setReason('');
      setClassLink(initialClassLink || '');
    }
  }, [open, initialDate, initialStartTime, initialEndTime, initialClassLink]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      title="Reschedule class"
      description={classLabel}
      hasUnsavedChanges={
        reason.trim().length > 0 ||
        date !== initialDate ||
        startTime !== initialStartTime ||
        endTime !== initialEndTime ||
        classLink.trim() !== (initialClassLink || '')
      }
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          date,
          startTime,
          endTime,
          reason,
          classLink: classLink.trim() || null,
        });
      }}
      footer={
        <>
          <Button type="button" variant="secondary" size="md" withArrow={false} onClick={onClose} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button type="submit" size="md" disabled={submitting} className="w-full sm:w-auto">
            {submitting ? 'Moving...' : 'Save new time'}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">Date</label>
          <DateTimeInput kind="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">Start (IST)</label>
          <DateTimeInput kind="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
        </div>
        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">End (IST)</label>
          <DateTimeInput kind="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
        </div>
      </div>
      <div>
        <label className="block text-xs font-medium text-academy-muted mb-1">
          Class / Meeting Link (optional)
        </label>
        <input
          type="url"
          value={classLink}
          onChange={(e) => setClassLink(e.target.value)}
          placeholder="https://zoom.us/j/... (leave blank to use batch default link)"
          className="w-full academy-input min-h-[44px] px-3.5 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-medium text-academy-muted mb-1">Reason (optional)</label>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Moved to evening slot"
          className="w-full academy-input min-h-[44px] px-3.5 text-sm"
        />
      </div>
    </Modal>
  );
}


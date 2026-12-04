import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, X } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { getTodayIstDateInput } from '../lib/time';
import { useToast } from '../context/ToastContext';
import { Button } from './Button';
import { Select } from './Select';
import { DateTimeInput } from './DateTimeInput';

export interface BatchOption {
  id: string;
  name: string;
  courseTitle: string;
  topics: Array<{ id: string; title: string; covered?: boolean }>;
}

interface AddSessionFormProps {
  batches: BatchOption[];
  compact?: boolean;
  onSubmitted?: () => void;
}

export function AddSessionForm({ batches, compact = false, onSubmitted }: AddSessionFormProps) {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();

  const [batchId, setBatchId] = useState(batches[0]?.id || '');
  const [date, setDate] = useState(getTodayIstDateInput());
  const [studentsPresent, setStudentsPresent] = useState('');
  const [topicId, setTopicId] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(!compact);
  const [files, setFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!batchId && batches[0]?.id) {
      setBatchId(batches[0].id);
    }
  }, [batches, batchId]);

  const selectedBatch = batches.find((b) => b.id === batchId) || batches[0];
  const topics = useMemo(() => selectedBatch?.topics || [], [selectedBatch]);

  useEffect(() => {
    if (topics.length > 0 && !topics.some((t) => t.id === topicId)) {
      const nextUncovered = topics.find((t) => !t.covered) || topics[0];
      setTopicId(nextUncovered.id);
    }
  }, [selectedBatch, topics, topicId]);

  const submitMutation = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append('batchId', batchId);
      form.append('date', date);
      form.append('studentsPresent', studentsPresent);
      form.append('topicId', topicId);
      if (notes.trim()) form.append('notes', notes.trim());
      for (const f of files) {
        form.append('screenshots', f);
      }
      return apiFetch('/sessions', { method: 'POST', body: form });
    },
    onSuccess: () => {
      setErrorMsg(null);
      setStudentsPresent('');
      setNotes('');
      setFiles([]);
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      pushToast({
        tag: 'Session submitted',
        title: 'Attendance & topic saved',
        message: 'Curriculum progress updated and admins notified.',
        variant: 'success',
      });
      onSubmitted?.();
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Failed to submit session';
      setErrorMsg(msg);
      pushToast({
        tag: 'Error',
        title: 'Could not submit session',
        message: msg,
        variant: 'error',
      });
    },
  });

  const handleFiles = (incoming: FileList | null) => {
    if (!incoming) return;
    const valid: File[] = [];
    for (const file of Array.from(incoming)) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setErrorMsg('Only JPG, PNG, and WEBP screenshots are allowed.');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        setErrorMsg('Each screenshot must be 5 MB or smaller.');
        continue;
      }
      valid.push(file);
    }
    if (valid.length > 0) {
      setErrorMsg(null);
      setFiles((prev) => [...prev, ...valid].slice(0, 5));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!batchId) return setErrorMsg('Please select a batch.');
    if (!date) return setErrorMsg('Please select the session date.');
    if (studentsPresent === '' || Number(studentsPresent) < 0) {
      return setErrorMsg('Please enter the number of students present.');
    }
    if (!topicId) return setErrorMsg('Please select the topic covered.');
    if (files.length === 0) {
      return setErrorMsg('Please upload at least one attendance screenshot.');
    }
    submitMutation.mutate();
  };

  if (batches.length === 0) {
    return (
      <div className="academy-card p-6">
        <h2 className="text-[15px] font-bold text-academy-text mb-2">Add session</h2>
        <p className="text-sm text-academy-muted">
          No batch is currently assigned to you. Once an admin assigns a batch, you can submit
          daily session attendance here.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="academy-card p-6">
      <h2 className="text-[15px] font-bold text-academy-text mb-4">Add session</h2>

      {errorMsg && (
        <div role="alert" className="mb-4 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Batch <span className="text-red-400">*</span>
          </label>
          <Select
            ariaLabel="Batch"
            value={batchId}
            onValueChange={setBatchId}
            placeholder="Select batch"
            options={batches.map((b) => ({ value: b.id, label: b.name }))}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Date <span className="text-red-400">*</span>
          </label>
          <DateTimeInput
            kind="date"
            aria-label="Session date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Students present <span className="text-red-400">*</span>
          </label>
          <input
            type="number"
            min={0}
            max={5000}
            placeholder="62"
            value={studentsPresent}
            onChange={(e) => setStudentsPresent(e.target.value)}
            className="w-full academy-input h-[44px] px-3.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Topic covered <span className="text-red-400">*</span>
          </label>
          <Select
            ariaLabel="Topic covered"
            value={topicId}
            onValueChange={setTopicId}
            placeholder="Select topic"
            options={topics.map((t) => ({ value: t.id, label: t.title }))}
          />
        </div>
      </div>

      {showNotes && (
        <div className="mt-4">
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Notes (optional)
          </label>
          <input
            type="text"
            placeholder="Key highlights, Q&A notes, or homework shared"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full academy-input min-h-[44px] px-3.5 py-2.5 text-sm"
          />
        </div>
      )}

      <div className="mt-4">
        <label className="block text-xs font-medium text-academy-muted mb-1.5">
          Screenshot of attendance <span className="text-red-400">*</span>
        </label>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-input border border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
            dragActive
              ? 'border-academy-primary bg-academy-primary/10'
              : 'border-academy-border bg-academy-bg/60 hover:border-academy-primary/60'
          }`}
        >
          <span className="text-xs sm:text-sm text-academy-muted">Drop image here or browse</span>
          <span className="text-[11px] text-academy-muted/70 mt-1">
            JPG, PNG or WEBP · max 5 MB
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>

        {files.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2">
            {files.map((f, idx) => (
              <span
                key={`${f.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-academy-pill-purpleBg text-academy-pill-purpleText px-3 py-1 text-xs"
              >
                <span className="truncate max-w-[160px]">{f.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  className="hover:text-white"
                  aria-label="Remove screenshot"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button type="submit" disabled={submitMutation.isPending}>
          {submitMutation.isPending ? 'Submitting...' : 'Submit session'}
        </Button>

        {compact && (
          <button
            type="button"
            onClick={() => setShowNotes((o) => !o)}
            aria-expanded={showNotes}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-academy-muted hover:text-academy-accent transition-colors"
          >
            <span>{showNotes ? 'Hide notes' : 'Add notes'}</span>
            <ChevronDown
              className={`w-4 h-4 text-[#c4b5fd] transition-transform duration-150 ${
                showNotes ? 'rotate-180' : ''
              }`}
            />
          </button>
        )}
      </div>
    </form>
  );
}

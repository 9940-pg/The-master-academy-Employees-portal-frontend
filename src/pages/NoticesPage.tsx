import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Clock, Paperclip, Pencil, Pin, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { DateTimeInput } from '../components/DateTimeInput';
import { HighlightText } from '../components/HighlightText';
import { Select } from '../components/Select';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { StatusPill } from '../components/StatusPill';
import { formatReadableDateTime, formatRelativeTime } from '../lib/time';
import { Modal } from '../components/Modal';

interface NoticeItem {
  id: string;
  title: string;
  message: string;
  audience: 'ALL_STUDENTS' | 'TRACK' | 'BATCH';
  trackId: string | null;
  trackName: string | null;
  batchId: string | null;
  batchName: string | null;
  priority: 'NORMAL' | 'IMPORTANT';
  pinned: boolean;
  expiresAt: string | null;
  expiresAtIst: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  authorLabel: string;
  audienceCount: number;
  createdAt: string;
  createdAtIst: string;
  editedAt: string | null;
  editedAtIst: string | null;
  isEdited?: boolean;
  isNew?: boolean;
  matchedTerms?: string[];
}

const TEMPLATES = [
  {
    label: 'Today no class',
    title: 'Today no class scheduled',
    message:
      'Please note there will be no live session today. Revised schedule updates will follow shortly.',
    priority: 'IMPORTANT' as const,
    pinned: true,
  },
  {
    label: 'Class rescheduled',
    title: 'Class timing rescheduled',
    message:
      'Today’s session timing has been shifted. Please check your Schedule tab for the updated IST slot.',
    priority: 'IMPORTANT' as const,
    pinned: true,
  },
  {
    label: 'Holiday',
    title: 'Academy Holiday Notice',
    message:
      'The Master Academy classes are paused for an official holiday. Regular batches resume tomorrow.',
    priority: 'NORMAL' as const,
    pinned: false,
  },
];

export function NoticesPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canWrite = user?.role !== 'STUDENT';
  const canDelete =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';
  const timeFormat = user?.settings?.timeFormat || '12h';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | 'IMPORTANT' | 'NORMAL'>('ALL');
  const [sortBy, setSortBy] = useState<'latest' | 'important' | 'updated'>('latest');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<'ALL_STUDENTS' | 'TRACK' | 'BATCH'>('ALL_STUDENTS');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [priority, setPriority] = useState<'NORMAL' | 'IMPORTANT'>('NORMAL');
  const [pinned, setPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const [editingNotice, setEditingNotice] = useState<NoticeItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [editPriority, setEditPriority] = useState<'NORMAL' | 'IMPORTANT'>('NORMAL');
  const [editPinned, setEditPinned] = useState(false);

  const queryParams = new URLSearchParams();
  if (debouncedSearch) queryParams.set('search', debouncedSearch);
  if (priorityFilter !== 'ALL') queryParams.set('priority', priorityFilter);
  if (sortBy !== 'latest') queryParams.set('sort', sortBy);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notices', debouncedSearch, priorityFilter, sortBy],
    queryFn: () =>
      apiFetch<{ notices: NoticeItem[] }>(
        `/notices${queryParams.toString() ? `?${queryParams.toString()}` : ''}`,
      ),
  });

  const { data: tracksData } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => apiFetch<{ tracks: Array<{ id: string; name: string }> }>('/tracks'),
    enabled: canWrite,
  });

  const { data: batchesData } = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiFetch<{ batches: Array<{ id: string; name: string }> }>('/batches'),
    enabled: canWrite,
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('message', message);
      fd.append('audience', audience);
      if (audience === 'TRACK' && trackId) fd.append('trackId', trackId);
      if (audience === 'BATCH' && batchId) fd.append('batchId', batchId);
      fd.append('priority', priority);
      fd.append('pinned', String(pinned));
      if (expiresAt) fd.append('expiresAt', expiresAt);
      if (file) fd.append('attachment', file);
      return apiFetch('/notices', { method: 'POST', body: fd });
    },
    onSuccess: () => {
      setModalOpen(false);
      setTitle('');
      setMessage('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({
        tag: 'Notice posted',
        title: 'Students notified',
        message: 'Your notice is live on the Notice Board.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Failed to post notice',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!editingNotice) throw new Error('No notice selected');
      return apiFetch(`/notices/${editingNotice.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle,
          message: editMessage,
          priority: editPriority,
          pinned: editPinned,
        }),
      });
    },
    onSuccess: () => {
      setEditingNotice(null);
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({
        tag: 'Notice updated',
        title: 'Changes saved',
        message: 'Original publication timestamp preserved and Last Updated timestamp recorded.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Failed to update notice',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/notices/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({ tag: 'Deleted', title: 'Notice removed', variant: 'success' });
    },
  });

  const openEditModal = (n: NoticeItem) => {
    setEditingNotice(n);
    setEditTitle(n.title);
    setEditMessage(n.message);
    setEditPriority(n.priority);
    setEditPinned(n.pinned);
  };

  if (isLoading && !data) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load notices." onRetry={() => refetch()} />;

  const notices = data?.notices ?? [];
  const hasActiveFilter = Boolean(debouncedSearch || priorityFilter !== 'ALL');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            Notice Board
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            Official announcements, holiday updates, and class schedule notices
          </p>
        </div>

        {canWrite && (
          <Button type="button" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1 inline" />
            Post Notice
          </Button>
        )}
      </div>

      {/* Search, Priority & Sort Controls */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-academy-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search notices by title, keyword, batch, or author..."
            aria-label="Search notices"
            className="w-full academy-input min-h-[44px] pl-10 pr-9 text-sm"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setDebouncedSearch('');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-academy-muted hover:text-academy-text p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="w-full sm:w-44">
          <Select
            ariaLabel="Filter by priority"
            value={priorityFilter}
            onValueChange={(v) => setPriorityFilter(v as 'ALL' | 'IMPORTANT' | 'NORMAL')}
            options={[
              { value: 'ALL', label: 'All priorities' },
              { value: 'IMPORTANT', label: 'Important only' },
              { value: 'NORMAL', label: 'Normal only' },
            ]}
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            ariaLabel="Sort notices"
            value={sortBy}
            onValueChange={(v) => setSortBy(v as 'latest' | 'important' | 'updated')}
            options={[
              { value: 'latest', label: 'Newest first' },
              { value: 'important', label: 'Important first' },
              { value: 'updated', label: 'Recently updated' },
            ]}
          />
        </div>
      </div>

      {notices.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-5 h-5" />}
          title={hasActiveFilter ? 'No matching results found' : 'No notices yet'}
          description={
            hasActiveFilter
              ? 'Try another keyword, remove a filter, or check different notice wording.'
              : canWrite
                ? 'Post an announcement or quick class update for your students.'
                : 'Important academy and batch notices will appear here.'
          }
          actionLabel={
            hasActiveFilter ? 'Clear filters' : canWrite ? 'Post Notice' : undefined
          }
          onAction={
            hasActiveFilter
              ? () => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setPriorityFilter('ALL');
                }
              : canWrite
                ? () => setModalOpen(true)
                : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
          {notices.map((n) => {
            const published = formatReadableDateTime(n.createdAt, timeFormat);
            const edited = n.editedAt ? formatReadableDateTime(n.editedAt, timeFormat) : null;
            return (
              <Card key={n.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      {n.pinned && <Pin className="w-4 h-4 text-academy-accent shrink-0" />}
                      <h2 className="text-base font-bold text-academy-text">
                        <HighlightText
                          text={n.title}
                          query={debouncedSearch}
                          terms={n.matchedTerms}
                        />
                      </h2>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {n.isNew && <StatusPill label="New" variant="green" />}
                      <StatusPill
                        label={n.priority === 'IMPORTANT' ? 'Important' : 'Normal'}
                        variant={n.priority === 'IMPORTANT' ? 'red' : 'purple'}
                      />
                    </div>
                  </div>

                  <p className="text-sm text-academy-text/90 leading-relaxed whitespace-pre-wrap">
                    <HighlightText
                      text={n.message}
                      query={debouncedSearch}
                      terms={n.matchedTerms}
                    />
                  </p>

                  {n.attachmentUrl && (
                    <a
                      href={getApiUrl(n.attachmentUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-full bg-academy-bg border border-academy-border px-3.5 py-1.5 text-xs font-medium text-academy-accent hover:border-academy-primary"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>{n.attachmentName || 'Download attachment'}</span>
                    </a>
                  )}
                </div>

                <div className="pt-3 border-t border-academy-border/50 space-y-2 text-xs text-academy-muted">
                  {/* Automatic Publication & Last Updated Date/Time */}
                  <div className="rounded-lg bg-academy-bg/60 border border-academy-border/50 px-3 py-2 space-y-1">
                    {published && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-semibold text-academy-text/90">
                          <Clock className="w-3 h-3 text-academy-accent" />
                          Published:
                        </span>
                        <span>Date: {published.dateLabel}</span>
                        <span>Time: {published.timeLabel}</span>
                        <span className="text-academy-muted/70">
                          ({formatRelativeTime(n.createdAt)})
                        </span>
                      </div>
                    )}
                    {edited && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-amber-300/90">
                        <span className="font-semibold">Last Updated:</span>
                        <span>Date: {edited.dateLabel}</span>
                        <span>Time: {edited.timeLabel}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-medium text-academy-text/90">
                        <HighlightText
                          text={n.authorLabel}
                          query={debouncedSearch}
                          terms={n.matchedTerms}
                        />
                      </span>
                      {n.batchName ? (
                        <>
                          <span> · </span>
                          <HighlightText
                            text={n.batchName}
                            query={debouncedSearch}
                            terms={n.matchedTerms}
                          />
                        </>
                      ) : n.trackName ? (
                        <>
                          <span> · </span>
                          <HighlightText
                            text={n.trackName}
                            query={debouncedSearch}
                            terms={n.matchedTerms}
                          />
                        </>
                      ) : (
                        <span> · All students</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {canWrite && (
                        <span className="inline-flex items-center gap-1 text-[11px] mr-1">
                          <Users className="w-3.5 h-3.5 text-academy-accent" />
                          {n.audienceCount} students
                        </span>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => openEditModal(n)}
                          className="text-academy-muted hover:text-academy-accent min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1"
                          title="Edit notice"
                          aria-label="Edit notice"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(n.id)}
                          className="text-red-400 hover:text-red-300 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1"
                          title="Delete notice"
                          aria-label="Delete notice"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Post a notice"
        size="md"
        hasUnsavedChanges={Boolean(title.trim() || message.trim())}
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setModalOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={createMutation.isPending}
              className="w-full sm:w-auto"
            >
              {createMutation.isPending ? 'Posting...' : 'Publish Notice'}
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap gap-2">
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setTitle(tpl.title);
                setMessage(tpl.message);
                setPriority(tpl.priority);
                setPinned(tpl.pinned);
              }}
              className="rounded-full bg-academy-pill-purpleBg border border-academy-border px-3 min-h-[44px] sm:min-h-0 sm:py-1.5 text-xs font-semibold text-academy-accent hover:border-academy-primary"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Title <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notice headline"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Message <span className="text-red-400">*</span>
          </label>
          <textarea
            rows={4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write announcement details..."
            className="w-full academy-input px-3.5 py-2.5 text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Audience</label>
            <Select
              ariaLabel="Audience"
              value={audience}
              onValueChange={(v) => setAudience(v as any)}
              options={[
                { value: 'ALL_STUDENTS', label: 'All students' },
                { value: 'TRACK', label: 'Specific Track' },
                { value: 'BATCH', label: 'Specific Batch' },
              ]}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Priority</label>
            <Select
              ariaLabel="Priority"
              value={priority}
              onValueChange={(v) => setPriority(v as any)}
              options={[
                { value: 'NORMAL', label: 'Normal' },
                { value: 'IMPORTANT', label: 'Important' },
              ]}
            />
          </div>
        </div>

        {audience === 'TRACK' && (
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Track</label>
            <Select
              ariaLabel="Select track"
              value={trackId}
              onValueChange={setTrackId}
              placeholder="Choose track"
              options={(tracksData?.tracks || []).map((t) => ({
                value: t.id,
                label: t.name,
              }))}
            />
          </div>
        )}

        {audience === 'BATCH' && (
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Batch</label>
            <Select
              ariaLabel="Select batch"
              value={batchId}
              onValueChange={setBatchId}
              placeholder="Choose batch"
              options={(batchesData?.batches || []).map((b) => ({
                value: b.id,
                label: b.name,
              }))}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Expiry date (optional)
            </label>
            <DateTimeInput
              kind="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl bg-academy-bg border border-academy-border cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="h-4 w-4 accent-academy-primary"
            />
            <span className="text-xs font-medium text-academy-text">Pin to top</span>
          </label>
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Attachment (optional, up to 20 MB)
          </label>
          <input
            type="file"
            aria-label="Upload notice attachment"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="w-full min-h-[44px] py-1.5 text-xs text-academy-muted file:mr-3 file:rounded-full file:border-0 file:bg-academy-pill-purpleBg file:px-4 file:py-2 file:text-xs file:font-semibold file:text-academy-accent"
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(editingNotice)}
        onClose={() => setEditingNotice(null)}
        title="Edit notice"
        size="md"
        onSubmit={(e) => {
          e.preventDefault();
          updateMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setEditingNotice(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={updateMutation.isPending}
              className="w-full sm:w-auto"
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Title <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            required
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            placeholder="Notice headline"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Message <span className="text-red-400">*</span>
          </label>
          <textarea
            rows={4}
            required
            value={editMessage}
            onChange={(e) => setEditMessage(e.target.value)}
            placeholder="Write announcement details..."
            className="w-full academy-input px-3.5 py-2.5 text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Priority</label>
            <Select
              ariaLabel="Edit notice priority"
              value={editPriority}
              onValueChange={(v) => setEditPriority(v as 'NORMAL' | 'IMPORTANT')}
              options={[
                { value: 'NORMAL', label: 'Normal' },
                { value: 'IMPORTANT', label: 'Important' },
              ]}
            />
          </div>

          <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl bg-academy-bg border border-academy-border cursor-pointer">
            <input
              type="checkbox"
              checked={editPinned}
              onChange={(e) => setEditPinned(e.target.checked)}
              className="h-4 w-4 accent-academy-primary"
            />
            <span className="text-xs font-medium text-academy-text">Pin to top</span>
          </label>
        </div>

        {editingNotice && (
          <p className="text-[11px] text-academy-muted">
            Original publication date & time will remain unchanged. Editing records a separate
            Last Updated timestamp automatically.
          </p>
        )}
      </Modal>
    </div>
  );
}


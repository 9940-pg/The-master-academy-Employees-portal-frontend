import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Download, ExternalLink, FileText, Link2, Plus, Search, Trash2, X } from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { HighlightText } from '../components/HighlightText';
import { Select } from '../components/Select';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { StatusPill } from '../components/StatusPill';
import { Modal } from '../components/Modal';

interface MaterialItem {
  id: string;
  title: string;
  description: string | null;
  kind: 'FILE' | 'LINK';
  fileUrl: string | null;
  externalUrl: string | null;
  originalName: string | null;
  fileSize: number | null;
  trackId: string | null;
  trackName: string | null;
  batchId: string | null;
  batchName: string | null;
  uploadedByLabel: string;
  createdAtIst: string;
  matchedTerms?: string[];
}

export function MaterialsPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';
  const showTrackFilter = user?.role === 'ADMIN' || user?.role === 'EMPLOYEE';

  const [trackId, setTrackId] = useState('all');
  const [kindFilter, setKindFilter] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<'FILE' | 'LINK'>('FILE');
  const [externalUrl, setExternalUrl] = useState('');
  const [targetTrackId, setTargetTrackId] = useState('');
  const [targetBatchId, setTargetBatchId] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const { data: tracksData } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => apiFetch<{ tracks: Array<{ id: string; name: string }> }>('/tracks'),
  });

  const { data: batchesData } = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiFetch<{ batches: Array<{ id: string; name: string; trackId: string }> }>('/batches'),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['materials', trackId, kindFilter, debouncedSearch],
    queryFn: () => {
      const qs = new URLSearchParams();
      if (trackId !== 'all') qs.set('trackId', trackId);
      if (kindFilter !== 'ALL') qs.set('kind', kindFilter);
      if (debouncedSearch) qs.set('search', debouncedSearch);
      return apiFetch<{ materials: MaterialItem[] }>(
        `/materials${qs.toString() ? `?${qs.toString()}` : ''}`,
      );
    },
  });

  const compressImageIfNeeded = async (rawFile: File): Promise<File> => {
    if (!rawFile.type.startsWith('image/') || rawFile.size < 300_000) return rawFile;
    try {
      const bitmap = await createImageBitmap(rawFile);
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return rawFile;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', 0.85),
      );
      if (blob && blob.size < rawFile.size) {
        return new File([blob], rawFile.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' });
      }
    } catch {
      // fall back to original file
    }
    return rawFile;
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('title', title);
      if (description) fd.append('description', description);
      fd.append('kind', kind);
      if (kind === 'LINK') fd.append('externalUrl', externalUrl);
      if (targetTrackId) fd.append('trackId', targetTrackId);
      if (targetBatchId) fd.append('batchId', targetBatchId);
      if (kind === 'FILE' && file) {
        const prepared = await compressImageIfNeeded(file);
        fd.append('file', prepared);
      }
      return apiFetch('/materials', { method: 'POST', body: fd });
    },
    onSuccess: () => {
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setExternalUrl('');
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['materials'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({
        tag: 'Uploaded',
        title: 'Study material added',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Upload failed',
        message: err instanceof ApiError ? err.message : 'Check file or URL',
        variant: 'error',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/materials/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['materials'] });
      pushToast({ tag: 'Deleted', title: 'Material removed', variant: 'success' });
    },
  });

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load study materials." onRetry={() => refetch()} />;

  const materials = data?.materials ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            Study Material
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            Private PDFs, decks, code archives, and curated resources per track and batch
          </p>
        </div>

        {canManage && (
          <Button type="button" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4 mr-1 inline" />
            Upload Material
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-academy-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search material title, description, batch, or file..."
            aria-label="Search study materials"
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

        <div className="w-40">
          <Select
            ariaLabel="Filter by material kind"
            value={kindFilter}
            onValueChange={setKindFilter}
            options={[
              { value: 'ALL', label: 'All types' },
              { value: 'FILE', label: 'Files / PDFs' },
              { value: 'LINK', label: 'External links' },
            ]}
          />
        </div>

        {showTrackFilter && (
          <div className="w-56">
            <Select
              ariaLabel="Filter by track"
              value={trackId}
              onValueChange={setTrackId}
              options={[
                { value: 'all', label: 'All tracks' },
                ...(tracksData?.tracks || []).map((t) => ({ value: t.id, label: t.name })),
              ]}
            />
          </div>
        )}
      </div>

      {materials.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title={debouncedSearch || kindFilter !== 'ALL' || trackId !== 'all' ? 'No matching results found' : 'No study materials yet'}
          description={
            debouncedSearch || kindFilter !== 'ALL' || trackId !== 'all'
              ? 'Try a different keyword or clear your active filters.'
              : canManage
                ? 'Upload PDFs, PPTX slides, ZIP code labs, or reference links for your track.'
                : 'Course notes and downloads shared by your trainers will appear here.'
          }
          actionLabel={
            debouncedSearch || kindFilter !== 'ALL' || trackId !== 'all'
              ? 'Clear filters'
              : canManage
                ? 'Upload Material'
                : undefined
          }
          onAction={
            debouncedSearch || kindFilter !== 'ALL' || trackId !== 'all'
              ? () => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setKindFilter('ALL');
                  setTrackId('all');
                }
              : canManage
                ? () => setModalOpen(true)
                : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
          {materials.map((m) => (
            <Card key={m.id} className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="w-10 h-10 rounded-xl bg-academy-pill-purpleBg border border-academy-border flex items-center justify-center text-[#c4b5fd] shrink-0">
                    {m.kind === 'FILE' ? <FileText className="w-5 h-5" /> : <Link2 className="w-5 h-5" />}
                  </span>
                  <div className="flex flex-wrap gap-1.5 justify-end">
                    {m.trackName && <StatusPill label={m.trackName} variant="purple" />}
                    {m.batchName && <StatusPill label={m.batchName} variant="grey" />}
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-bold text-academy-text leading-snug">
                    <HighlightText
                      text={m.title}
                      query={debouncedSearch}
                      terms={m.matchedTerms}
                    />
                  </h2>
                  {m.description && (
                    <p className="text-xs text-academy-muted mt-1 leading-relaxed">
                      <HighlightText
                        text={m.description}
                        query={debouncedSearch}
                        terms={m.matchedTerms}
                      />
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-academy-border/50 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-academy-text/90 truncate">
                    {m.uploadedByLabel}
                  </p>
                  <p className="text-[11px] text-academy-muted">{m.createdAtIst}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {m.kind === 'FILE' && m.fileUrl ? (
                    <a
                      href={getApiUrl(m.fileUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-academy-pill-purpleBg border border-academy-border px-3.5 min-h-[44px] sm:min-h-0 sm:h-8 text-xs font-semibold text-academy-accent hover:border-academy-primary"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </a>
                  ) : m.externalUrl ? (
                    <a
                      href={m.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-academy-pill-purpleBg border border-academy-border px-3.5 min-h-[44px] sm:min-h-0 sm:h-8 text-xs font-semibold text-academy-accent hover:border-academy-primary"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open link</span>
                    </a>
                  ) : null}

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(m.id)}
                      className="text-red-400 hover:text-red-300 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1.5"
                      title="Delete material"
                      aria-label="Delete material"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Upload study material"
        size="md"
        hasUnsavedChanges={Boolean(title.trim() || description.trim() || externalUrl.trim() || file)}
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
              {createMutation.isPending ? 'Saving...' : 'Save Material'}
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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Week 2 Reference Deck"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes, lab instructions..."
            className="w-full academy-input px-3.5 py-2 text-sm resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Type</label>
            <Select
              ariaLabel="Material type"
              value={kind}
              onValueChange={(v) => setKind(v as 'FILE' | 'LINK')}
              options={[
                { value: 'FILE', label: 'File upload (max 20 MB)' },
                { value: 'LINK', label: 'External resource link' },
              ]}
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Track</label>
            <Select
              ariaLabel="Target track"
              value={targetTrackId}
              onValueChange={setTargetTrackId}
              placeholder="Select track"
              options={(tracksData?.tracks || []).map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Batch (optional — leave blank for whole track)
          </label>
          <Select
            ariaLabel="Target batch"
            value={targetBatchId}
            onValueChange={setTargetBatchId}
            placeholder="All batches in track"
            options={[
              { value: '', label: 'All batches in track' },
              ...(batchesData?.batches || []).map((b) => ({ value: b.id, label: b.name })),
            ]}
          />
        </div>

        {kind === 'FILE' ? (
          <div className="space-y-1.5 min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              File (PDF, PPTX, DOCX, ZIP, JPG, PNG, WEBP · max 20 MB)
            </label>
            <input
              type="file"
              aria-label="Upload material file"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full min-h-[44px] py-1.5 text-xs text-academy-muted file:mr-3 file:rounded-full file:border-0 file:bg-academy-pill-purpleBg file:px-4 file:py-2 file:text-xs file:font-semibold file:text-academy-accent"
            />
            <p className="text-[11px] text-academy-muted leading-relaxed">
              Images are automatically compressed before upload. For recordings or files over 20 MB, choose &ldquo;External resource link&rdquo; and paste a Google Drive or OneDrive URL.
            </p>
          </div>
        ) : (
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Resource URL <span className="text-red-400">*</span>
            </label>
            <input
              type="url"
              required
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://..."
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}


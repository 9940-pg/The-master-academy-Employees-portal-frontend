import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bookmark,
  Columns3,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  Megaphone,
  MoreVertical,
  Plus,
  Printer,
  Table as TableIcon,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Select } from '../components/Select';
import { HighlightText } from '../components/HighlightText';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { UserAvatar } from '../components/UserAvatar';
import { Modal } from '../components/Modal';
import { Drawer } from '../components/Drawer';

interface StudentRow {
  id: string;
  name: string;
  email: string;
  designation: string;
  displayName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  phone: string;
  college: string;
  trackId: string | null;
  trackName: string;
  batchId: string | null;
  batchName: string;
  matchedTerms?: string[];
  photoUrl: string | null;
  isDemo: boolean;
}

interface StudentDetail {
  id: string;
  name: string;
  displayName: string;
  email: string;
  role: string;
  designation: string;
  status: 'ACTIVE' | 'INACTIVE' | 'PENDING';
  isDemo: boolean;
  photoUrl: string | null;
  phone: string;
  college: string;
  joiningDate: string;
  joiningDateIst: string;
  track: { id: string; name: string } | null;
  batch: { id: string; name: string; courseTitle: string; trainerLabel: string } | null;
  attendanceSummary: {
    sessionsHeld: number;
    coveredTopics: number;
    totalTopics: number;
    progressPercent: number;
  };
  recentSessions: Array<{
    id: string;
    dateIst: string;
    topicTitle: string;
    trainerLabel: string;
    studentsPresent: number;
    status: string;
  }>;
  canDelete: boolean;
}

interface FilterPreset {
  id: string;
  label: string;
  search: string;
  trackId: string;
  batchId: string;
  status: string;
}

type StudentCol = 'track' | 'batch' | 'contact' | 'status';

const PRESETS_STORAGE_KEY = 'tma-student-filter-presets';
const COLS_STORAGE_KEY = 'tma-student-visible-cols';

interface CsvPreviewResult {
  dryRun: boolean;
  totalRows: number;
  validCount: number;
  errorCount: number;
  preview: Array<{
    rowNumber: number;
    name: string;
    email: string;
    trackName: string;
    batchName: string;
    valid: boolean;
    error?: string;
  }>;
}

export function StudentsPage() {
  const { id: routeId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const canManage =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';
  const showTrackFilter = user?.role === 'ADMIN' || user?.role === 'EMPLOYEE';

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [trackId, setTrackId] = useState('all');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(t);
  }, [search]);
  const [batchId, setBatchId] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(routeId || null);

  // Table power-ups (bulk select without bulk delete, saved presets, column visibility)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [colsOpen, setColsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Record<StudentCol, boolean>>(() => {
    try {
      const raw = localStorage.getItem(COLS_STORAGE_KEY);
      if (raw) return { track: true, batch: true, contact: true, status: true, ...JSON.parse(raw) };
    } catch {
      // ignore storage errors
    }
    return { track: true, batch: true, contact: true, status: true };
  });
  const [presets, setPresets] = useState<FilterPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [bulkBatchOpen, setBulkBatchOpen] = useState(false);
  const [bulkBatchId, setBulkBatchId] = useState('');
  const [bulkNoticeOpen, setBulkNoticeOpen] = useState(false);
  const [bulkNoticeTitle, setBulkNoticeTitle] = useState('');
  const [bulkNoticeBody, setBulkNoticeBody] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [fName, setFName] = useState('');
  const [fEmail, setFEmail] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fCollege, setFCollege] = useState('');
  const [fTrackId, setFTrackId] = useState('');
  const [fBatchId, setFBatchId] = useState('');

  const [csvOpen, setCsvOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvText, setCsvText] = useState(
    'name,email,phone,college,track,batch\nAditi Rao,aditi.student@example.com,+91 9811100222,COEP Pune,Python and AI,Python with AI – Batch A',
  );
  const [csvPreview, setCsvPreview] = useState<CsvPreviewResult | null>(null);

  const [confirmTarget, setConfirmTarget] = useState<StudentDetail | null>(null);

  useEffect(() => {
    setSelectedId(routeId || null);
  }, [routeId]);

  const openDetail = (id: string) => {
    setSelectedId(id);
    navigate(`/students/${id}`);
  };

  const closeDetail = () => {
    setSelectedId(null);
    if (routeId) navigate('/students');
  };

  const { data: tracksData } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => apiFetch<{ tracks: Array<{ id: string; name: string }> }>('/tracks'),
  });

  const { data: batchesData } = useQuery({
    queryKey: ['batches', trackId],
    queryFn: () =>
      apiFetch<{ batches: Array<{ id: string; name: string; trackId: string }> }>(
        `/batches${trackId !== 'all' ? `?trackId=${trackId}` : ''}`,
      ),
  });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['students', debouncedSearch, trackId, batchId, status, page],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '12',
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(trackId !== 'all' ? { trackId } : {}),
        ...(batchId !== 'all' ? { batchId } : {}),
        ...(status !== 'all' ? { status } : {}),
      });
      return apiFetch<{
        students: StudentRow[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/students?${qs.toString()}`);
    },
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['student-detail', selectedId],
    queryFn: () => apiFetch<{ student: StudentDetail }>(`/students/${selectedId}`),
    enabled: Boolean(selectedId),
  });

  useEffect(() => {
    try {
      localStorage.setItem(COLS_STORAGE_KEY, JSON.stringify(visibleCols));
    } catch {
      // ignore
    }
  }, [visibleCols]);

  const toggleColumn = (col: StudentCol) => {
    setVisibleCols((prev) => ({ ...prev, [col]: !prev[col] }));
  };

  const saveCurrentPreset = () => {
    const label =
      search.trim() ||
      (trackId !== 'all'
        ? tracksData?.tracks.find((t) => t.id === trackId)?.name
        : status !== 'all'
          ? status
          : `Preset ${presets.length + 1}`);
    const next: FilterPreset[] = [
      { id: `${Date.now()}`, label: label || 'Filter', search, trackId, batchId, status },
      ...presets.slice(0, 4),
    ];
    setPresets(next);
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    pushToast({
      tag: 'Filter saved',
      title: `Preset "${label}" saved`,
      message: 'Click the preset chip anytime to re-apply.',
      variant: 'success',
    });
  };

  const applyPreset = (p: FilterPreset) => {
    setSearch(p.search);
    setTrackId(p.trackId);
    setBatchId(p.batchId);
    setStatus(p.status);
    setPage(1);
  };

  const removePreset = (id: string) => {
    const next = presets.filter((p) => p.id !== id);
    setPresets(next);
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!fTrackId && tracksData?.tracks?.[0]?.id) {
      setFTrackId(tracksData.tracks[0].id);
    }
  }, [tracksData, fTrackId]);

  const formBatches = (batchesData?.batches || []).filter(
    (b) => !fTrackId || b.trackId === fTrackId,
  );

  useEffect(() => {
    if (formBatches.length > 0 && !formBatches.some((b) => b.id === fBatchId)) {
      setFBatchId(formBatches[0].id);
    }
  }, [formBatches, fBatchId]);

  const saveStudentMutation = useMutation({
    mutationFn: () =>
      editing
        ? apiFetch(`/students/${editing.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              name: fName,
              phone: fPhone,
              college: fCollege,
              trackId: fTrackId,
              batchId: fBatchId,
            }),
          })
        : apiFetch<{ emailPreview?: { setPasswordLink: string } }>('/students', {
            method: 'POST',
            body: JSON.stringify({
              name: fName,
              email: fEmail,
              phone: fPhone,
              college: fCollege,
              trackId: fTrackId,
              batchId: fBatchId,
            }),
          }),
    onSuccess: (res: any) => {
      setFormOpen(false);
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      pushToast({
        tag: editing ? 'Updated' : 'Student added',
        title: editing ? 'Student details updated' : `${fName} invited`,
        message: res?.emailPreview?.setPasswordLink
          ? `Set-password link generated (${res.emailPreview.setPasswordLink})`
          : 'Changes saved',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Could not save student',
        message: err instanceof ApiError ? err.message : 'Check fields and try again',
        variant: 'error',
      });
    },
  });

  const csvPreviewMutation = useMutation({
    mutationFn: async (dryRun: boolean) => {
      if (csvFile) {
        const fd = new FormData();
        fd.append('file', csvFile);
        return apiFetch<CsvPreviewResult | { importedCount: number }>(
          `/students/import?dryRun=${dryRun}`,
          { method: 'POST', body: fd },
        );
      }
      return apiFetch<CsvPreviewResult | { importedCount: number }>(
        `/students/import?dryRun=${dryRun}`,
        {
          method: 'POST',
          body: JSON.stringify({ csvText, dryRun }),
        },
      );
    },
    onSuccess: (res, dryRun) => {
      if (dryRun) {
        setCsvPreview(res as CsvPreviewResult);
      } else {
        setCsvOpen(false);
        setCsvPreview(null);
        setCsvFile(null);
        queryClient.invalidateQueries({ queryKey: ['students'] });
        queryClient.invalidateQueries({ queryKey: ['batches'] });
        pushToast({
          tag: 'CSV Imported',
          title: `${(res as { importedCount: number }).importedCount} students added`,
          message: 'Welcome set-password emails have been sent.',
          variant: 'success',
        });
      }
    },
    onError: (err) => {
      pushToast({
        tag: 'Import error',
        title: 'CSV validation failed',
        message: err instanceof ApiError ? err.message : 'Check CSV columns',
        variant: 'error',
      });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/students/${id}/restore`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Restored',
        title: 'Student restored',
        message: 'Student account and enrollment restored.',
        variant: 'success',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean; id: string; message: string }>(`/students/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: (res, deletedId) => {
      setConfirmTarget(null);
      closeDetail();
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['deleted-users'] });
      pushToast({
        tag: 'Moved to Recently deleted',
        title: res.message || 'Student removed',
        message: 'Past attendance counts remain intact.',
        variant: 'success',
        durationMs: 10000,
        actionLabel: 'Undo',
        onAction: () => {
          void restoreMutation.mutateAsync(deletedId);
        },
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Delete failed',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const bulkAssignMutation = useMutation({
    mutationFn: async ({ ids, targetBatchId }: { ids: string[]; targetBatchId: string }) => {
      const targetBatch = (batchesData?.batches || []).find((b) => b.id === targetBatchId);
      for (const sid of ids) {
        await apiFetch(`/students/${sid}`, {
          method: 'PATCH',
          body: JSON.stringify({
            batchId: targetBatchId,
            ...(targetBatch?.trackId ? { trackId: targetBatch.trackId } : {}),
          }),
        });
      }
      return ids.length;
    },
    onSuccess: (count) => {
      setBulkBatchOpen(false);
      setSelectedIds(new Set());
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      pushToast({
        tag: 'Bulk assigned',
        title: `Moved ${count} student${count === 1 ? '' : 's'}`,
        message: 'Batch enrollment updated.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Bulk assign failed',
        message: err instanceof ApiError ? err.message : 'Unable to assign batch',
        variant: 'error',
      });
    },
  });

  const bulkNoticeMutation = useMutation({
    mutationFn: ({ title, message }: { title: string; message: string }) =>
      apiFetch('/notices', {
        method: 'POST',
        body: JSON.stringify({
          title,
          message,
          audience: batchId !== 'all' ? 'BATCH' : trackId !== 'all' ? 'TRACK' : 'ALL_STUDENTS',
          ...(batchId !== 'all' ? { batchId } : {}),
          ...(trackId !== 'all' ? { trackId } : {}),
          priority: 'NORMAL',
        }),
      }),
    onSuccess: () => {
      setBulkNoticeOpen(false);
      setBulkNoticeTitle('');
      setBulkNoticeBody('');
      setSelectedIds(new Set());
      queryClient.invalidateQueries({ queryKey: ['notices'] });
      pushToast({
        tag: 'Notice sent',
        title: 'Announcement published',
        message: 'Selected cohort students have been notified.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Notice failed',
        message: err instanceof ApiError ? err.message : 'Check fields and try again',
        variant: 'error',
      });
    },
  });

  const openAdd = () => {
    setEditing(null);
    setFName('');
    setFEmail('');
    setFPhone('');
    setFCollege('');
    setFormOpen(true);
  };

  const openEdit = (s: StudentRow) => {
    setEditing(s);
    setFName(s.name);
    setFEmail(s.email);
    setFPhone(s.phone);
    setFCollege(s.college);
    if (s.trackId) setFTrackId(s.trackId);
    if (s.batchId) setFBatchId(s.batchId);
    setFormOpen(true);
  };

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError) return <ErrorState message="Could not load students." onRetry={() => refetch()} />;

  const students = data?.students ?? [];
  const totalPages = data?.totalPages ?? 1;
  const detail = detailData?.student;

  const allOnPageSelected =
    students.length > 0 && students.every((s) => selectedIds.has(s.id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      const next = new Set(selectedIds);
      students.forEach((s) => next.delete(s.id));
      setSelectedIds(next);
    } else {
      const next = new Set(selectedIds);
      students.forEach((s) => next.add(s.id));
      setSelectedIds(next);
    }
  };

  const toggleRowSelect = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const exportCsv = () => {
    const rows =
      selectedIds.size > 0 ? students.filter((s) => selectedIds.has(s.id)) : students;
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const header = ['Name', 'Email', 'Track', 'Batch', 'College', 'Phone', 'Status'].join(',');
    const lines = rows.map((s) =>
      [s.name, s.email, s.trackName, s.batchName, s.college, s.phone, s.status].map(esc).join(','),
    );
    const blob = new Blob([[header, ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `students-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const rows =
      selectedIds.size > 0 ? students.filter((s) => selectedIds.has(s.id)) : students;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      window.print();
      return;
    }
    const trs = rows
      .map(
        (s) =>
          `<tr><td>${s.name}</td><td>${s.email}</td><td>${s.trackName}</td><td>${s.batchName}</td><td>${s.college || '—'}</td><td>${s.status}</td></tr>`,
      )
      .join('');
    win.document.write(
      `<!doctype html><html><head><title>Students Summary | The Master Academy</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:18px;margin-bottom:4px}p{font-size:12px;color:#555}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12px}th,td{border:1px solid #ddd;padding:8px;text-align:left}th{background:#f5f3ff}</style></head><body><h1>The Master Academy — Students Summary</h1><p>Exported ${new Date().toLocaleString('en-IN')} · ${rows.length} student(s)</p><table><thead><tr><th>Name</th><th>Email</th><th>Track</th><th>Batch</th><th>College</th><th>Status</th></tr></thead><tbody>${trs}</tbody></table></body></html>`,
    );
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            Students
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            Click any student to open their profile &amp; summary ({data?.total ?? 0} active)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full bg-academy-sidebar border border-academy-border p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${
                viewMode === 'table' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 min-h-[44px] sm:min-h-0 sm:py-1 font-semibold transition-colors ${
                viewMode === 'grid' ? 'bg-academy-pill-purpleBg text-academy-text' : 'text-academy-muted'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Grid</span>
            </button>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            withArrow={false}
            onClick={exportCsv}
            disabled={students.length === 0}
          >
            <Download className="w-3.5 h-3.5 mr-1 inline" />
            CSV
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            withArrow={false}
            onClick={exportPdf}
            disabled={students.length === 0}
          >
            <Printer className="w-3.5 h-3.5 mr-1 inline" />
            PDF
          </Button>

          {canManage && (
            <>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                withArrow={false}
                onClick={() => setCsvOpen(true)}
              >
                <FileSpreadsheet className="w-4 h-4 mr-1.5 inline" />
                CSV Import
              </Button>
              <Button type="button" onClick={openAdd}>
                <Plus className="w-4 h-4 mr-1 inline" />
                Add Student
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters + Saved presets + Column toggle */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, phone, college..."
            className="academy-input h-[44px] px-3.5 text-sm w-full sm:w-64"
          />

          {showTrackFilter && (
            <div className="w-48">
              <Select
                ariaLabel="Filter by track"
                value={trackId}
                onValueChange={(v) => {
                  setTrackId(v);
                  setBatchId('all');
                  setPage(1);
                }}
                options={[
                  { value: 'all', label: 'All tracks' },
                  ...(tracksData?.tracks || []).map((t) => ({ value: t.id, label: t.name })),
                ]}
              />
            </div>
          )}

          <div className="w-56">
            <Select
              ariaLabel="Filter by batch"
              value={batchId}
              onValueChange={(v) => {
                setBatchId(v);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All batches' },
                ...(batchesData?.batches || []).map((b) => ({ value: b.id, label: b.name })),
              ]}
            />
          </div>

          <div className="w-40">
            <Select
              ariaLabel="Filter by status"
              value={status}
              onValueChange={(v) => {
                setStatus(v);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All statuses' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'INACTIVE', label: 'Inactive' },
              ]}
            />
          </div>

          <button
            type="button"
            onClick={saveCurrentPreset}
            className="inline-flex items-center gap-1.5 h-[44px] rounded-xl border border-academy-border bg-academy-card px-3 text-xs font-medium text-academy-muted hover:text-academy-text"
          >
            <Bookmark className="w-3.5 h-3.5" />
            Save filter
          </button>

          {viewMode === 'table' && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setColsOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 h-[44px] rounded-xl border border-academy-border bg-academy-card px-3 text-xs font-medium text-academy-muted hover:text-academy-text"
              >
                <Columns3 className="w-3.5 h-3.5" />
                Columns
              </button>
              {colsOpen && (
                <div className="absolute right-0 mt-1.5 w-44 academy-card p-2 z-popover space-y-1 text-xs">
                  {(
                    [
                      ['track', 'Track'],
                      ['batch', 'Batch'],
                      ['contact', 'College / Phone'],
                      ['status', 'Status'],
                    ] as Array<[StudentCol, string]>
                  ).map(([colKey, colLabel]) => (
                    <label
                      key={colKey}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-white/5 cursor-pointer text-academy-text"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCols[colKey]}
                        onChange={() => toggleColumn(colKey)}
                        className="accent-academy-primary"
                      />
                      <span>{colLabel}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {presets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-academy-muted">Saved filters:</span>
            {presets.map((p) => (
              <span
                key={p.id}
                data-compact-chip="true"
                className="inline-flex items-center gap-1.5 rounded-full border border-academy-border bg-academy-card px-2.5 py-1 text-academy-text"
              >
                <button
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="hover:text-academy-accent"
                >
                  {p.label}
                </button>
                <button
                  type="button"
                  onClick={() => removePreset(p.id)}
                  aria-label={`Remove ${p.label}`}
                  className="text-academy-muted hover:text-red-400"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bulk actions bar (NO bulk delete) */}
      {canManage && selectedIds.size > 0 && (
        <div className="academy-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-academy-primary/40">
          <span className="text-xs font-semibold text-academy-text">
            {selectedIds.size} student{selectedIds.size === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              onClick={() => {
                setBulkBatchId(batchesData?.batches?.[0]?.id || '');
                setBulkBatchOpen(true);
              }}
            >
              Assign batch
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              onClick={() => setBulkNoticeOpen(true)}
            >
              <Megaphone className="w-3.5 h-3.5 mr-1 inline" />
              Send notice
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {students.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title={debouncedSearch ? 'No matching results found' : 'No students yet — Add student'}
          description={
            debouncedSearch
              ? 'Try another name, email prefix, ID, college, or batch keyword.'
              : 'Add individual students or bulk import via CSV to assign them to tracks and batches.'
          }
          actionLabel={
            debouncedSearch ? 'Clear search' : canManage ? 'Add student' : undefined
          }
          onAction={
            debouncedSearch
              ? () => {
                  setSearch('');
                  setDebouncedSearch('');
                }
              : canManage
                ? openAdd
                : undefined
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
          {students.map((s) => {
            const pill = statusToPill(s.status);
            return (
              <Card
                key={s.id}
                clickable
                onClick={() => openDetail(s.id)}
                className="flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <UserAvatar name={s.name} photoUrl={s.photoUrl} size="md" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-academy-text truncate">
                          <HighlightText
                            text={s.displayName}
                            query={debouncedSearch}
                            terms={s.matchedTerms}
                          />
                        </h3>
                        <p className="text-xs text-academy-muted truncate">
                          <HighlightText
                            text={s.email}
                            query={debouncedSearch}
                            terms={s.matchedTerms}
                          />
                        </p>
                      </div>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>

                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-academy-muted">Track</span>
                      <span className="text-academy-text font-medium truncate">{s.trackName}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-academy-muted">Batch</span>
                      <span className="text-academy-text font-medium truncate">{s.batchName}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-academy-muted">College</span>
                      <span className="text-academy-text/90 truncate">{s.college || '—'}</span>
                    </div>
                  </div>
                </div>

                <div
                  className="pt-3 border-t border-academy-border/50 flex justify-end gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    withArrow={false}
                    onClick={() => openDetail(s.id)}
                  >
                    View
                  </Button>
                  {canManage && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      withArrow={false}
                      onClick={() => openEdit(s)}
                    >
                      Edit
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="space-y-4">
          {/* Phone stacked cards (<768px) */}
          <div className="md:hidden space-y-2.5">
            {students.map((s) => {
              const pill = statusToPill(s.status);
              return (
                <div
                  key={s.id}
                  data-person-row="true"
                  onClick={() => openDetail(s.id)}
                  className="rounded-2xl border border-academy-border/60 bg-academy-bg/60 p-3.5 space-y-2.5 cursor-pointer hover:border-academy-primary/60 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar name={s.name} photoUrl={s.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-academy-text truncate">{s.displayName}</p>
                        <p className="text-xs text-academy-muted truncate">{s.email}</p>
                      </div>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-academy-muted">
                    <span>{s.trackName}</span>
                    <span>· {s.batchName}</span>
                    {s.college && <span>· {s.college}</span>}
                  </div>
                  <div
                    className="flex items-center justify-end gap-2 pt-2 border-t border-academy-border/40"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      withArrow={false}
                      onClick={() => openDetail(s.id)}
                    >
                      View
                    </Button>
                    {canManage && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        withArrow={false}
                        onClick={() => openEdit(s)}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-academy-border/60 text-xs text-academy-muted">
                  {canManage && (
                    <th className="py-3 pr-3 w-8">
                      <input
                        type="checkbox"
                        aria-label="Select all students on page"
                        checked={allOnPageSelected}
                        onChange={toggleSelectAll}
                        className="accent-academy-primary"
                      />
                    </th>
                  )}
                  <th className="py-3 pr-4 font-medium">Student</th>
                  {visibleCols.track && <th className="py-3 pr-4 font-medium">Track</th>}
                  {visibleCols.batch && <th className="py-3 pr-4 font-medium">Batch</th>}
                  {visibleCols.contact && <th className="py-3 pr-4 font-medium">College / Phone</th>}
                  {visibleCols.status && <th className="py-3 pr-4 font-medium">Status</th>}
                  {canManage && <th className="py-3 w-10 text-right font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40 text-sm">
                {students.map((s) => {
                  const pill = statusToPill(s.status);
                  return (
                    <tr
                      key={s.id}
                      data-person-row="true"
                      onClick={() => openDetail(s.id)}
                      className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                    >
                      {canManage && (
                        <td
                          className="py-3.5 pr-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Select ${s.name}`}
                            checked={selectedIds.has(s.id)}
                            onChange={() => toggleRowSelect(s.id)}
                            className="accent-academy-primary"
                          />
                        </td>
                      )}
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={s.name} photoUrl={s.photoUrl} size="sm" />
                          <div>
                            <p className="font-medium text-academy-text">
                              <HighlightText
                                text={s.displayName}
                                query={debouncedSearch}
                                terms={s.matchedTerms}
                              />
                            </p>
                            <p className="text-xs text-academy-muted">
                              <HighlightText
                                text={s.email}
                                query={debouncedSearch}
                                terms={s.matchedTerms}
                              />
                            </p>
                          </div>
                        </div>
                      </td>
                      {visibleCols.track && (
                        <td className="py-3.5 pr-4 text-xs text-academy-text whitespace-nowrap">
                          <HighlightText
                            text={s.trackName}
                            query={debouncedSearch}
                            terms={s.matchedTerms}
                          />
                        </td>
                      )}
                      {visibleCols.batch && (
                        <td className="py-3.5 pr-4 text-xs text-academy-text whitespace-nowrap">
                          <HighlightText
                            text={s.batchName}
                            query={debouncedSearch}
                            terms={s.matchedTerms}
                          />
                        </td>
                      )}
                      {visibleCols.contact && (
                        <td className="py-3.5 pr-4 text-xs text-academy-muted whitespace-nowrap">
                          <div>
                            <HighlightText
                              text={s.college || '—'}
                              query={debouncedSearch}
                              terms={s.matchedTerms}
                            />
                          </div>
                          <div>
                            <HighlightText
                              text={s.phone || ''}
                              query={debouncedSearch}
                              terms={s.matchedTerms}
                            />
                          </div>
                        </td>
                      )}
                      {visibleCols.status && (
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          <StatusPill label={pill.label} variant={pill.variant} />
                        </td>
                      )}
                      {canManage && (
                        <td
                          className="py-3.5 text-right relative"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            aria-label={`Actions for ${s.name}`}
                            onClick={() => setMenuOpenId((id) => (id === s.id ? null : s.id))}
                            className="p-1.5 rounded-lg text-academy-muted hover:text-white"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {menuOpenId === s.id && (
                            <div className="absolute right-0 mt-1 w-40 academy-card p-1.5 z-popover text-left">
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  openDetail(s.id);
                                }}
                                className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                              >
                                View profile
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  openEdit(s);
                                }}
                                className="w-full text-left rounded-lg px-3 py-1.5 text-xs text-academy-text hover:bg-white/5"
                              >
                                Edit student
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-academy-border/50 text-xs text-academy-muted">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  withArrow={false}
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  withArrow={false}
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Add/Edit Student Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'Add student'}
        size="md"
        hasUnsavedChanges={Boolean(fName.trim() || fEmail.trim() || fPhone.trim() || fCollege.trim())}
        onSubmit={(e) => {
          e.preventDefault();
          saveStudentMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setFormOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={saveStudentMutation.isPending}
              className="w-full sm:w-auto"
            >
              {saveStudentMutation.isPending ? 'Saving...' : editing ? 'Save changes' : 'Add & send invite'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Full name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              placeholder="Pranit Kulkarni"
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Email <span className="text-red-400">*</span>
            </label>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={fEmail}
              onChange={(e) => setFEmail(e.target.value)}
              placeholder="pranit@example.com"
              className="w-full academy-input min-h-[44px] px-3.5 text-sm disabled:opacity-60"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              Phone <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              value={fPhone}
              onChange={(e) => setFPhone(e.target.value)}
              placeholder="+91 98..."
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">
              College <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              required
              value={fCollege}
              onChange={(e) => setFCollege(e.target.value)}
              placeholder="COEP Pune"
              className="w-full academy-input min-h-[44px] px-3.5 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Track</label>
            <Select
              ariaLabel="Student track"
              value={fTrackId}
              onValueChange={setFTrackId}
              options={(tracksData?.tracks || []).map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1">Batch</label>
            <Select
              ariaLabel="Student batch"
              value={fBatchId}
              onValueChange={setFBatchId}
              placeholder="Select batch"
              options={formBatches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </div>
        </div>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={csvOpen}
        onClose={() => {
          setCsvOpen(false);
          setCsvPreview(null);
        }}
        title="CSV Student Import"
        description="Columns: name,email,phone,college,track,batch. Preview & validate rows before importing."
        size="lg"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => csvPreviewMutation.mutate(true)}
              disabled={csvPreviewMutation.isPending}
              className="w-full sm:w-auto"
            >
              Validate &amp; Preview
            </Button>
            <Button
              type="button"
              size="md"
              disabled={!csvPreview || csvPreview.validCount === 0 || csvPreviewMutation.isPending}
              onClick={() => csvPreviewMutation.mutate(false)}
              className="w-full sm:w-auto"
            >
              Import {csvPreview?.validCount || 0} valid rows
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-full bg-academy-pill-purpleBg border border-academy-border px-4 min-h-[44px] text-xs font-semibold text-academy-accent cursor-pointer hover:border-academy-primary">
            <Upload className="w-3.5 h-3.5" />
            <span>{csvFile ? csvFile.name : 'Choose CSV file'}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                setCsvFile(e.target.files?.[0] || null);
                setCsvPreview(null);
              }}
            />
          </label>
          {csvFile && (
            <button
              type="button"
              onClick={() => setCsvFile(null)}
              className="text-xs text-academy-muted hover:text-white min-h-[44px] px-2"
            >
              Clear file
            </button>
          )}
        </div>

        {!csvFile && (
          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setCsvPreview(null);
            }}
            className="w-full academy-input p-3 text-xs font-mono"
          />
        )}

        {csvPreview && (
          <div className="rounded-xl bg-academy-bg border border-academy-border p-4 space-y-3 max-h-60 overflow-y-auto overflow-x-auto">
            <div className="flex items-center gap-3 text-xs">
              <StatusPill label={`${csvPreview.validCount} valid`} variant="green" />
              <StatusPill
                label={`${csvPreview.errorCount} errors`}
                variant={csvPreview.errorCount > 0 ? 'red' : 'grey'}
              />
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-academy-muted border-b border-academy-border/60">
                  <th className="py-1.5 pr-2">Row</th>
                  <th className="py-1.5 pr-2">Name</th>
                  <th className="py-1.5 pr-2">Email</th>
                  <th className="py-1.5">Validation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-academy-border/40">
                {csvPreview.preview.map((r) => (
                  <tr key={r.rowNumber}>
                    <td className="py-1.5 pr-2 text-academy-muted">#{r.rowNumber}</td>
                    <td className="py-1.5 pr-2 text-academy-text">{r.name || '—'}</td>
                    <td className="py-1.5 pr-2 text-academy-muted">{r.email || '—'}</td>
                    <td className="py-1.5">
                      {r.valid ? (
                        <span className="text-academy-pill-greenText">OK ({r.batchName})</span>
                      ) : (
                        <span className="text-red-400">{r.error}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Student Detail Drawer (desktop) / Full-screen sheet (phones) */}
      <Drawer
        open={Boolean(selectedId)}
        onClose={closeDetail}
        title={detail?.displayName || detail?.name || 'Loading...'}
        subtitle={detail ? `${detail.email} · Joined ${detail.joiningDateIst}` : undefined}
        headerLeading={
          <UserAvatar
            name={detail?.name || 'Student'}
            photoUrl={detail?.photoUrl}
            size="lg"
          />
        }
        closeLabel="Close student detail"
      >
        {detailLoading || !detail ? (
          <p className="text-sm text-academy-muted">Loading student profile...</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill
                label={statusToPill(detail.status).label}
                variant={statusToPill(detail.status).variant}
              />
              {detail.track && <StatusPill label={detail.track.name} variant="purple" />}
              {detail.isDemo && <StatusPill label="Demo" variant="purple" />}
            </div>

            <div className="academy-card p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-academy-text">Contact &amp; Enrollment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <span className="text-academy-muted block">Phone</span>
                  <span className="text-academy-text break-words">{detail.phone || '—'}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-academy-muted block">College</span>
                  <span className="text-academy-text break-words">{detail.college || '—'}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-academy-muted block">Batch</span>
                  {detail.batch ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/batches/${detail.batch!.id}`)}
                      className="text-academy-accent hover:underline font-medium text-left min-h-[44px] sm:min-h-0 inline-flex items-center"
                    >
                      {detail.batch.name}
                    </button>
                  ) : (
                    <span className="text-academy-text">Unassigned</span>
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-academy-muted block">Assigned Trainer</span>
                  <span className="text-academy-text break-words">{detail.batch?.trainerLabel || '—'}</span>
                </div>
              </div>
            </div>

            <div className="academy-card p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-academy-text">Attendance &amp; Progress</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border/60 p-3">
                  <span className="text-academy-muted block">Sessions Held</span>
                  <span className="text-lg font-bold text-academy-text">
                    {detail.attendanceSummary.sessionsHeld}
                  </span>
                </div>
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border/60 p-3">
                  <span className="text-academy-muted block">Topics Covered</span>
                  <span className="text-lg font-bold text-academy-text">
                    {detail.attendanceSummary.coveredTopics}/{detail.attendanceSummary.totalTopics}
                  </span>
                </div>
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border/60 p-3">
                  <span className="text-academy-muted block">Syllabus</span>
                  <span className="text-lg font-bold text-academy-text">
                    {detail.attendanceSummary.progressPercent}%
                  </span>
                </div>
              </div>
            </div>

            <div className="academy-card p-5 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-academy-text">Recent Sessions</h3>
              {detail.recentSessions.length === 0 ? (
                <p className="text-academy-muted">No sessions recorded for this batch yet.</p>
              ) : (
                <div className="space-y-2">
                  {detail.recentSessions.map((rs) => (
                    <div
                      key={rs.id}
                      className="flex items-center justify-between gap-2 border-b border-academy-border/40 pb-2 last:border-none"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-academy-text truncate">{rs.topicTitle}</p>
                        <p className="text-academy-muted">
                          {rs.dateIst} · {rs.trainerLabel} · {rs.studentsPresent} present
                        </p>
                      </div>
                      <StatusPill
                        label={statusToPill(rs.status).label}
                        variant={statusToPill(rs.status).variant}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detail.canDelete && (
              <div className="rounded-2xl border border-red-500/40 bg-red-500/[0.05] p-5 space-y-3">
                <h3 className="text-sm font-bold text-red-400">Danger zone</h3>
                <p className="text-xs text-academy-muted leading-relaxed">
                  Soft-deleting {detail.displayName} revokes portal login immediately and moves them
                  to Recently deleted. Impact: removed from batch{' '}
                  {detail.batch?.name || 'None'}; historical session attendance stays intact.
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmTarget(detail)}
                  className="inline-flex items-center gap-2 rounded-full border border-red-500/70 px-4 min-h-[44px] text-xs font-semibold text-red-400 hover:bg-red-500/15 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete student
                </button>
              </div>
            )}
          </>
        )}
      </Drawer>

      {/* Bulk Assign Batch Modal */}
      <Modal
        open={bulkBatchOpen}
        onClose={() => setBulkBatchOpen(false)}
        title={`Assign batch (${selectedIds.size} selected)`}
        size="sm"
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setBulkBatchOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="md"
              disabled={!bulkBatchId || bulkAssignMutation.isPending}
              onClick={() =>
                bulkAssignMutation.mutate({
                  ids: Array.from(selectedIds),
                  targetBatchId: bulkBatchId,
                })
              }
              className="w-full sm:w-auto"
            >
              {bulkAssignMutation.isPending ? 'Updating...' : 'Apply batch'}
            </Button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1.5">
            Target batch
          </label>
          <Select
            ariaLabel="Target batch"
            value={bulkBatchId}
            onValueChange={setBulkBatchId}
            options={(batchesData?.batches || []).map((b) => ({
              value: b.id,
              label: b.name,
            }))}
          />
        </div>
      </Modal>

      {/* Bulk Notice Modal */}
      <Modal
        open={bulkNoticeOpen}
        onClose={() => setBulkNoticeOpen(false)}
        title="Send cohort notice"
        size="sm"
        hasUnsavedChanges={Boolean(bulkNoticeTitle.trim() || bulkNoticeBody.trim())}
        onSubmit={(e) => {
          e.preventDefault();
          bulkNoticeMutation.mutate({ title: bulkNoticeTitle, message: bulkNoticeBody });
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setBulkNoticeOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="md"
              disabled={bulkNoticeMutation.isPending}
              className="w-full sm:w-auto"
            >
              {bulkNoticeMutation.isPending ? 'Sending...' : 'Publish notice'}
            </Button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Notice title
          </label>
          <input
            type="text"
            required
            value={bulkNoticeTitle}
            onChange={(e) => setBulkNoticeTitle(e.target.value)}
            placeholder="Reminder: Tomorrow's lab submission"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Message
          </label>
          <textarea
            rows={4}
            required
            value={bulkNoticeBody}
            onChange={(e) => setBulkNoticeBody(e.target.value)}
            placeholder="Write announcement details..."
            className="w-full academy-input p-3 text-sm"
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title={`Delete ${confirmTarget?.displayName || 'student'}?`}
        description={`Impact: ${confirmTarget?.batch?.name || 'No batch'} enrollment removed, portal login revoked. Type "${confirmTarget?.name || ''}" below to confirm moving them to Recently deleted.`}
        confirmLabel="Move to Recently deleted"
        requireText={confirmTarget?.name}
        variant="destructive"
        isLoading={deleteMutation.isPending}
        onConfirm={() => {
          if (confirmTarget) deleteMutation.mutate(confirmTarget.id);
        }}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}


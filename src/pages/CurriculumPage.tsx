import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusPill, statusToPill } from '../components/StatusPill';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';
import { Select } from '../components/Select';
import { Modal } from '../components/Modal';

interface TopicItem {
  id: string;
  moduleId: string;
  title: string;
  durationMinutes: number;
  order: number;
  status: 'COVERED' | 'PENDING';
}

interface ModuleItem {
  id: string;
  courseId: string;
  title: string;
  order: number;
  topics: TopicItem[];
}

interface CourseItem {
  id: string;
  title: string;
  shortName: string;
  activeBatchId: string | null;
  batches: Array<{ id: string; name: string; status: string }>;
  progress: { covered: number; total: number; percent: number };
  modules: ModuleItem[];
}

export function CurriculumPage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const canEdit =
    user?.role === 'ADMIN' || user?.role === 'MAIN_TRAINER' || user?.role === 'TRAINER';

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(
    searchParams.get('course'),
  );
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [editMode, setEditMode] = useState(false);
  const [addModuleOpen, setAddModuleOpen] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [topicModalModuleId, setTopicModalModuleId] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicDuration, setNewTopicDuration] = useState('25');
  const [deleteTopicTarget, setDeleteTopicTarget] = useState<TopicItem | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['courses', selectedBatchId],
    queryFn: () =>
      apiFetch<{ courses: CourseItem[] }>(
        selectedBatchId ? `/courses?batchId=${encodeURIComponent(selectedBatchId)}` : '/courses',
      ),
  });

  const courses = data?.courses ?? [];
  const activeCourse = courses.find((c) => c.id === selectedCourseId) || courses[0] || null;

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['courses'] });
    queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
  };

  const addModuleMutation = useMutation({
    mutationFn: () =>
      apiFetch('/modules', {
        method: 'POST',
        body: JSON.stringify({
          courseId: activeCourse!.id,
          title: newModuleTitle,
        }),
      }),
    onSuccess: () => {
      setAddModuleOpen(false);
      setNewModuleTitle('');
      invalidate();
      pushToast({
        tag: 'Saved',
        title: 'Module added',
        message: 'Curriculum updated.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Failed to add module',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const addTopicMutation = useMutation({
    mutationFn: () =>
      apiFetch('/topics', {
        method: 'POST',
        body: JSON.stringify({
          moduleId: topicModalModuleId!,
          title: newTopicTitle,
          durationMinutes: Number(newTopicDuration || 20),
        }),
      }),
    onSuccess: () => {
      setTopicModalModuleId(null);
      setNewTopicTitle('');
      setNewTopicDuration('25');
      invalidate();
      pushToast({
        tag: 'Saved',
        title: 'Topic added',
        message: 'Curriculum updated.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Failed to add topic',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const reorderTopicsMutation = useMutation({
    mutationFn: (orderedIds: string[]) =>
      apiFetch('/topics/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ orderedIds }),
      }),
    onSuccess: invalidate,
  });

  const deleteTopicMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/topics/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setDeleteTopicTarget(null);
      invalidate();
      pushToast({
        tag: 'Deleted',
        title: 'Topic removed',
        message: 'Curriculum updated.',
        variant: 'success',
      });
    },
  });

  const moveTopic = (topics: TopicItem[], index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= topics.length) return;
    const copy = [...topics];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    reorderTopicsMutation.mutate(copy.map((t) => t.id));
  };

  if (isLoading) return <PageSkeleton cards={3} />;
  if (isError) return <ErrorState message="Could not load curriculum." onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Curriculum
        </h1>
        {canEdit && activeCourse && (
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              onClick={() => setEditMode((m) => !m)}
            >
              <span className="inline-flex items-center gap-1.5">
                <Pencil className="w-3.5 h-3.5" />
                {editMode ? 'Done editing' : 'Edit topics'}
              </span>
            </Button>
            <Button type="button" onClick={() => setAddModuleOpen(true)}>
              Add Module
            </Button>
          </div>
        )}
      </div>

      {/* Course Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {courses.map((c) => {
            const isSelected = activeCourse?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCourseId(c.id);
                  setSelectedBatchId('');
                }}
                className={`rounded-full px-4 min-h-[44px] sm:min-h-0 sm:py-1.5 text-xs font-semibold transition-colors ${
                  isSelected
                    ? 'bg-academy-pill-purpleBg border border-academy-primary/60 text-academy-text shadow-glowSm'
                    : 'bg-academy-sidebar border border-academy-border text-academy-muted hover:text-academy-text'
                }`}
              >
                {isSelected ? c.title : c.shortName}
              </button>
            );
          })}
        </div>

        {activeCourse && activeCourse.batches.length > 1 && (
          <div className="min-w-[200px]">
            <Select
              ariaLabel="Select batch progress"
              value={selectedBatchId || activeCourse.activeBatchId || ''}
              onValueChange={setSelectedBatchId}
              options={activeCourse.batches.map((b) => ({ value: b.id, label: b.name }))}
            />
          </div>
        )}
      </div>

      {/* Modules & Topics */}
      {!activeCourse ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No courses configured"
          description="Courses and modules will appear here once added."
        />
      ) : (
        <div className="space-y-5">
          {activeCourse.modules.map((mod, mIdx) => (
            <div key={mod.id} className="academy-card p-6">
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="text-[15px] font-bold text-academy-text">
                  Module {mIdx + 1}: {mod.title}
                </h2>
                {canEdit && editMode && (
                  <button
                    type="button"
                    onClick={() => setTopicModalModuleId(mod.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-academy-border bg-academy-bg px-3 min-h-[44px] sm:min-h-0 sm:py-1 text-xs text-academy-accent hover:border-academy-primary"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add topic</span>
                  </button>
                )}
              </div>

              {mod.topics.length === 0 ? (
                <p className="text-xs text-academy-muted">No topics in this module yet.</p>
              ) : (
                <div className="divide-y divide-academy-border/40">
                  {mod.topics.map((topic, tIdx) => {
                    const pill = statusToPill(topic.status);
                    return (
                      <div
                        key={topic.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="sm:w-1/2 text-sm text-academy-text">{topic.title}</div>
                        <div className="flex items-center justify-between sm:justify-end gap-6 sm:w-1/2">
                          <span className="text-xs text-academy-muted">
                            {topic.durationMinutes} min
                          </span>
                          <div className="flex items-center gap-2">
                            <StatusPill label={pill.label} variant={pill.variant} />
                            {canEdit && editMode && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={tIdx === 0}
                                  onClick={() => moveTopic(mod.topics, tIdx, -1)}
                                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 text-academy-muted hover:text-academy-text disabled:opacity-30"
                                  aria-label="Move topic up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={tIdx === mod.topics.length - 1}
                                  onClick={() => moveTopic(mod.topics, tIdx, 1)}
                                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 text-academy-muted hover:text-academy-text disabled:opacity-30"
                                  aria-label="Move topic down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTopicTarget(topic)}
                                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 text-academy-muted hover:text-red-400"
                                  aria-label="Delete topic"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <p className="text-xs text-academy-muted">
        Admins and Main Trainers can edit. Trainers see this read-only and pick a topic when
        adding a session.
      </p>

      {/* Add Module Modal */}
      <Modal
        open={addModuleOpen}
        onClose={() => setAddModuleOpen(false)}
        title="Add Module"
        size="sm"
        hasUnsavedChanges={newModuleTitle.trim().length > 0}
        onSubmit={(e) => {
          e.preventDefault();
          addModuleMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setAddModuleOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button type="submit" size="md" disabled={addModuleMutation.isPending} className="w-full sm:w-auto">
              Save Module
            </Button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Module title <span className="text-red-400">*</span>
          </label>
          <input
            required
            value={newModuleTitle}
            onChange={(e) => setNewModuleTitle(e.target.value)}
            placeholder="e.g. Prompt Engineering & Deployment"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>
      </Modal>

      {/* Add Topic Modal */}
      <Modal
        open={Boolean(topicModalModuleId)}
        onClose={() => setTopicModalModuleId(null)}
        title="Add Topic"
        size="sm"
        hasUnsavedChanges={newTopicTitle.trim().length > 0}
        onSubmit={(e) => {
          e.preventDefault();
          addTopicMutation.mutate();
        }}
        footer={
          <>
            <Button
              type="button"
              variant="secondary"
              size="md"
              withArrow={false}
              onClick={() => setTopicModalModuleId(null)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button type="submit" size="md" disabled={addTopicMutation.isPending} className="w-full sm:w-auto">
              Save Topic
            </Button>
          </>
        }
      >
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Topic title <span className="text-red-400">*</span>
          </label>
          <input
            required
            value={newTopicTitle}
            onChange={(e) => setNewTopicTitle(e.target.value)}
            placeholder="e.g. Building an AI Agent with Python"
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-academy-muted mb-1">
            Duration (minutes) <span className="text-red-400">*</span>
          </label>
          <input
            type="number"
            min={5}
            max={240}
            value={newTopicDuration}
            onChange={(e) => setNewTopicDuration(e.target.value)}
            className="w-full academy-input min-h-[44px] px-3.5 text-sm"
          />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTopicTarget)}
        title="Delete curriculum topic?"
        description={`Remove "${deleteTopicTarget?.title}" from this module?`}
        confirmLabel="Delete topic"
        isLoading={deleteTopicMutation.isPending}
        onCancel={() => setDeleteTopicTarget(null)}
        onConfirm={() => deleteTopicTarget && deleteTopicMutation.mutate(deleteTopicTarget.id)}
      />
    </div>
  );
}

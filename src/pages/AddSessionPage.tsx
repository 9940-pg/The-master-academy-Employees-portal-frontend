import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { AddSessionForm, BatchOption } from '../components/AddSessionForm';
import { StatusPill, statusToPill } from '../components/StatusPill';

export function AddSessionPage() {
  const { data: dashData, isLoading } = useQuery({
    queryKey: ['trainer-dashboard'],
    queryFn: () =>
      apiFetch<{
        myBatches: BatchOption[];
        recentOwnSessions: Array<{
          id: string;
          batchName: string;
          topicTitle: string;
          dateIst: string;
          studentsPresent: number;
          status: string;
        }>;
      }>('/dashboard/trainer'),
  });

  if (isLoading) {
    return <div className="academy-card p-8 text-sm text-academy-muted">Loading form...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-academy-text tracking-tight">Add Session</h1>
        <p className="text-xs text-academy-muted mt-1">
          Submit attendance and topic covered for your class day (one session per batch per date).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <AddSessionForm batches={dashData?.myBatches ?? []} />
        </div>

        <div className="lg:col-span-5 academy-card p-6 space-y-4">
          <h2 className="text-base font-bold text-academy-text">Recently submitted</h2>
          {(dashData?.recentOwnSessions ?? []).length === 0 ? (
            <p className="text-xs text-academy-muted">No sessions submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {dashData!.recentOwnSessions.map((s) => {
                const pill = statusToPill(s.status);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between border-b border-academy-border/40 pb-3 last:border-none last:pb-0"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-semibold text-academy-text truncate">
                        {s.topicTitle}
                      </p>
                      <p className="text-xs text-academy-muted mt-0.5">
                        {s.batchName} · {s.dateIst} · {s.studentsPresent} present
                      </p>
                    </div>
                    <StatusPill label={pill.label} variant={pill.variant} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


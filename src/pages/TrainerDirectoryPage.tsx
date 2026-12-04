import { useQuery } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Card } from '../components/Card';
import { UserAvatar } from '../components/UserAvatar';
import { StatusPill } from '../components/StatusPill';
import { EmptyState, ErrorState, PageSkeleton } from '../components/StateViews';

interface TrainerDirectoryItem {
  id: string;
  name: string;
  designation: string;
  displayName: string;
  photoUrl: string | null;
  bio: string;
  qualification: string;
  tracks: Array<{ id: string; name: string }>;
}

export function TrainerDirectoryPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['trainers-directory'],
    queryFn: () => apiFetch<{ trainers: TrainerDirectoryItem[] }>('/students/trainers-directory'),
  });

  if (isLoading) return <PageSkeleton cards={3} />;
  if (isError) {
    return <ErrorState message="Could not load trainers directory." onRetry={() => refetch()} />;
  }

  const trainers = data?.trainers ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Trainers
        </h1>
        <p className="text-xs text-academy-muted mt-1">
          Meet your track mentors and faculty at The Master Academy
        </p>
      </div>

      {trainers.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="w-5 h-5" />}
          title="No trainers available yet"
          description="Your track trainers will appear here once assigned."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
          {trainers.map((t) => (
            <Card key={t.id} className="flex flex-col gap-4">
              <div className="flex items-start gap-3.5">
                <UserAvatar name={t.name} photoUrl={t.photoUrl} size="lg" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-academy-text leading-snug">
                    {t.displayName}
                  </h2>
                  {t.qualification && (
                    <p className="text-xs text-academy-muted mt-0.5">{t.qualification}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {t.tracks.map((tr) => (
                      <StatusPill key={tr.id} label={tr.name} variant="purple" />
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-xs sm:text-[13px] text-academy-muted leading-relaxed">
                {t.bio || 'Mentor at The Master Academy guiding students through live hands-on cohorts.'}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}


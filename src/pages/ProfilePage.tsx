import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, FileText, Trash2, UploadCloud } from 'lucide-react';
import { apiFetch, ApiError, getApiUrl } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/Button';
import { UserAvatar } from '../components/UserAvatar';
import { AvatarCropModal } from '../components/AvatarCropModal';
import { ErrorState, PageSkeleton } from '../components/StateViews';

interface DocItem {
  id: string;
  name: string;
  url: string;
  uploadedAt: string;
}

interface ProfileData {
  name: string;
  displayName?: string;
  email: string;
  role: string;
  designation?: string | null;
  phone: string;
  address?: string;
  qualification?: string;
  skills?: string;
  bio?: string;
  workingElsewhere?: string;
  emergencyContact?: string;
  college?: string;
  trackName?: string;
  batchName?: string;
  tracks?: Array<{ id: string; name: string }>;
  photoUrl: string | null;
  documents: DocItem[];
  completion: number;
}

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const { refreshUser } = useAuth();

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [qualification, setQualification] = useState('');
  const [skills, setSkills] = useState('');
  const [bio, setBio] = useState('');
  const [workingElsewhere, setWorkingElsewhere] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [college, setCollege] = useState('');
  const [cropFile, setCropFile] = useState<File | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-profile'],
    queryFn: () => apiFetch<{ profile: ProfileData }>('/profile'),
  });

  const profile = data?.profile;

  useEffect(() => {
    if (profile) {
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setQualification(profile.qualification || '');
      setSkills(profile.skills || '');
      setBio(profile.bio || '');
      setWorkingElsewhere(profile.workingElsewhere || '');
      setEmergencyContact(profile.emergencyContact || '');
      setCollege(profile.college || '');
    }
  }, [profile]);

  const isDirty = Boolean(
    profile &&
      (phone !== (profile.phone || '') ||
        address !== (profile.address || '') ||
        qualification !== (profile.qualification || '') ||
        skills !== (profile.skills || '') ||
        bio !== (profile.bio || '') ||
        workingElsewhere !== (profile.workingElsewhere || '') ||
        emergencyContact !== (profile.emergencyContact || '') ||
        college !== (profile.college || '')),
  );

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch('/profile', {
        method: 'PUT',
        body: JSON.stringify(
          profile?.role === 'STUDENT'
            ? { phone, college }
            : {
                phone,
                address,
                qualification,
                skills,
                bio,
                workingElsewhere,
                emergencyContact,
              },
        ),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      refreshUser();
      pushToast({
        tag: 'Profile saved',
        title: 'Your profile has been updated',
        message: 'Completion percentage updated.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Save failed',
        message: err instanceof ApiError ? err.message : 'Unable to save profile',
        variant: 'error',
      });
    },
  });

  const uploadAvatarBlob = async (blob: Blob) => {
    const form = new FormData();
    form.append('avatar', new File([blob], 'avatar.webp', { type: 'image/webp' }));
    try {
      await apiFetch('/profile/avatar', { method: 'POST', body: form });
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['my-settings'] });
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      await refreshUser();
      pushToast({
        tag: 'Photo updated',
        title: 'Profile photo saved',
        message: 'Your avatar is updated across the portal.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        tag: 'Upload failed',
        title: 'Could not upload photo',
        message: err instanceof ApiError ? err.message : 'Max size 2 MB (JPG/PNG/WEBP)',
        variant: 'error',
      });
    }
  };

  const removeAvatarMutation = useMutation({
    mutationFn: () => apiFetch('/profile/avatar', { method: 'DELETE' }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['my-settings'] });
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      await refreshUser();
      pushToast({
        tag: 'Photo removed',
        title: 'Avatar reset to initials',
        message: 'Profile photo removed.',
        variant: 'success',
      });
    },
  });

  const uploadDocsMutation = useMutation({
    mutationFn: async (files: FileList) => {
      const form = new FormData();
      for (const f of Array.from(files)) {
        form.append('documents', f);
      }
      return apiFetch('/profile/documents', { method: 'POST', body: form });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      refreshUser();
      pushToast({
        tag: 'Uploaded',
        title: 'Documents uploaded',
        message: 'Resume / ID proof saved privately.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Upload failed',
        title: 'Could not upload document',
        message:
          err instanceof ApiError ? err.message : 'Check file type (PDF/JPG/PNG, max 5 MB)',
        variant: 'error',
      });
    },
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId: string) =>
      apiFetch(`/profile/documents/${docId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['trainer-dashboard'] });
      refreshUser();
    },
  });

  if (isLoading) return <PageSkeleton cards={3} />;
  if (isError || !profile) {
    return <ErrorState message="Could not load your profile." onRetry={() => refetch()} />;
  }

  const completion = profile.completion ?? 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
            My Profile
          </h1>
          <p className="text-xs text-academy-muted mt-1">
            Complete your details after first login · {profile.email}
          </p>
        </div>

        <span className="self-start sm:self-auto rounded-full bg-academy-pill-purpleBg border border-academy-border px-4 py-1.5 text-xs font-semibold text-academy-accent">
          {completion}% complete
        </span>
      </div>

      {/* Full-width Profile Completion Progress Bar */}
      <div className="h-2.5 w-full rounded-full bg-academy-cardTop overflow-hidden border border-academy-border/50">
        <div
          className="h-full rounded-full bg-gradient-to-r from-academy-primary to-academy-primaryEnd transition-all duration-300"
          style={{ width: `${completion}%` }}
        />
      </div>

      {/* Profile Photo Card */}
      <div className="academy-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar name={profile.name} photoUrl={profile.photoUrl} size="xl" />
          <div>
            <h2 className="text-base font-bold text-academy-text">
              {profile.displayName || profile.name}
            </h2>
            <p className="text-xs text-academy-muted mt-0.5">
              Upload a JPG, PNG, or WEBP photo (max 2 MB) with square crop.
            </p>
            {profile.tracks && profile.tracks.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {profile.tracks.map((tr) => (
                  <span
                    key={tr.id}
                    className="rounded-full bg-academy-pill-purpleBg border border-academy-border px-2.5 py-0.5 text-[11px] font-semibold text-academy-accent"
                  >
                    {tr.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 cursor-pointer rounded-full border border-academy-border bg-academy-bg px-4 min-h-[44px] sm:h-9 sm:min-h-0 text-xs font-semibold text-academy-text hover:border-academy-primary transition-colors">
            <Camera className="w-3.5 h-3.5 text-academy-accent" />
            <span>{profile.photoUrl ? 'Change photo' : 'Upload photo'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                  pushToast({
                    tag: 'Invalid file',
                    title: 'Unsupported image type',
                    message: 'Use JPG, PNG, or WEBP.',
                    variant: 'error',
                  });
                  return;
                }
                if (file.size > 2 * 1024 * 1024) {
                  pushToast({
                    tag: 'Too large',
                    title: 'Photo exceeds 2 MB',
                    message: 'Choose an image smaller than 2 MB.',
                    variant: 'error',
                  });
                  return;
                }
                setCropFile(file);
              }}
            />
          </label>

          {profile.photoUrl && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              withArrow={false}
              disabled={removeAvatarMutation.isPending}
              onClick={() => removeAvatarMutation.mutate()}
            >
              Remove photo
            </Button>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveMutation.mutate();
        }}
        className="space-y-6"
      >
        {profile.role === 'STUDENT' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="academy-card p-6 space-y-4 min-w-0">
              <h2 className="text-base font-bold text-academy-text">Student Details</h2>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-academy-muted mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  disabled
                  value={profile.name}
                  className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm truncate opacity-80 cursor-not-allowed"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-academy-muted mb-1.5">Phone</label>
                <input
                  type="text"
                  placeholder="+91 98XXXXXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-academy-muted mb-1.5">
                  College / Institution
                </label>
                <input
                  type="text"
                  placeholder="COEP Technological University"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
                />
              </div>
            </div>

            <div className="academy-card p-6 space-y-4 min-w-0">
              <h2 className="text-base font-bold text-academy-text">Academic Enrollment</h2>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-academy-muted mb-1.5">Track</label>
                <input
                  type="text"
                  disabled
                  value={profile.trackName || 'Unassigned'}
                  className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm truncate opacity-80 cursor-not-allowed"
                />
              </div>
              <div className="min-w-0">
                <label className="block text-xs font-medium text-academy-muted mb-1.5">Batch</label>
                <input
                  type="text"
                  disabled
                  value={profile.batchName || 'Unassigned'}
                  className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm truncate opacity-80 cursor-not-allowed"
                />
              </div>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Card 1: Personal */}
          <div className="academy-card p-6 space-y-4 min-w-0">
            <h2 className="text-base font-bold text-academy-text">Personal</h2>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Full name (set by admin)
              </label>
              <input
                type="text"
                disabled
                value={profile.name}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm truncate opacity-80 cursor-not-allowed"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">Phone</label>
              <input
                type="text"
                placeholder="+91 98XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Address
              </label>
              <input
                type="text"
                placeholder="City, State"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Card 2: Professional */}
          <div className="academy-card p-6 space-y-4 min-w-0">
            <h2 className="text-base font-bold text-academy-text">Professional</h2>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Qualification
              </label>
              <input
                type="text"
                placeholder="B.E. Computer Science"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">Skills</label>
              <input
                type="text"
                placeholder="Python, AI, Automation"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Bio (visible in Trainer Directory)
              </label>
              <textarea
                rows={2}
                placeholder="Short teaching bio and domain focus..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full min-w-0 academy-input px-4 py-2.5 text-sm resize-none"
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Currently working elsewhere
              </label>
              <input
                type="text"
                placeholder="No / Part-time details"
                value={workingElsewhere}
                onChange={(e) => setWorkingElsewhere(e.target.value)}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Card 3: Emergency and documents */}
          <div className="academy-card p-6 space-y-4 min-w-0">
            <h2 className="text-base font-bold text-academy-text">Emergency and documents</h2>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Emergency contact
              </label>
              <input
                type="text"
                placeholder="Name & phone number"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                className="w-full min-w-0 academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
            </div>

            <label className="flex flex-col items-center justify-center rounded-input border border-dashed border-academy-border bg-academy-bg/60 hover:border-academy-primary/60 px-4 py-6 text-center cursor-pointer transition-colors">
              <UploadCloud className="w-5 h-5 text-academy-muted mb-1.5" />
              <span className="text-sm text-academy-muted">
                {uploadDocsMutation.isPending ? 'Uploading...' : 'Upload resume and ID proof'}
              </span>
              <span className="text-[11px] text-academy-muted/70 mt-1">
                PDF, JPG, PNG · max 5 MB
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    uploadDocsMutation.mutate(e.target.files);
                  }
                }}
              />
            </label>

            {profile.documents.length > 0 && (
              <div className="space-y-2 pt-1">
                {profile.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-academy-bg px-3 py-2 border border-academy-border/60 text-xs"
                  >
                    <a
                      href={getApiUrl(doc.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2 text-academy-accent hover:underline truncate"
                    >
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{doc.name}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => deleteDocMutation.mutate(doc.id)}
                      className="text-academy-muted hover:text-red-400 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1"
                      aria-label="Remove document"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        )}

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={saveMutation.isPending}>
            {saveMutation.isPending ? 'Saving...' : 'Save profile'}
          </Button>
          {isDirty && (
            <span className="text-xs text-academy-pill-amberText">You have unsaved changes.</span>
          )}
        </div>
      </form>

      <AvatarCropModal
        file={cropFile}
        onClose={() => setCropFile(null)}
        onSave={uploadAvatarBlob}
      />
    </div>
  );
}

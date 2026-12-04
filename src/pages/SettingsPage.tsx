import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Camera, Check, HardDrive, Moon, Shield, Sun, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { formatRoleLabel } from '../lib/person';
import { useAuth, UserSettings } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/Button';
import { UserAvatar } from '../components/UserAvatar';
import { AvatarCropModal } from '../components/AvatarCropModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ErrorState, PageSkeleton } from '../components/StateViews';
import { Select } from '../components/Select';

interface SettingsResponse {
  account: {
    id: string;
    name: string;
    email: string;
    role: 'ADMIN' | 'EMPLOYEE' | 'MAIN_TRAINER' | 'TRAINER' | 'STUDENT';
    designation?: string | null;
    displayName?: string;
    photoUrl: string | null;
  };
  settings: UserSettings;
  portalSettings?: {
    allowParallelClasses: boolean;
    studentsCanSeeJoinLink: boolean;
  };
}

function passwordStrength(pwd: string): { label: string; score: number; color: string } {
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/[0-9]/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (score <= 1) return { label: 'Weak', score, color: 'bg-red-500' };
  if (score === 2) return { label: 'Fair', score, color: 'bg-amber-400' };
  if (score === 3) return { label: 'Good', score, color: 'bg-sky-400' };
  return { label: 'Strong', score, color: 'bg-emerald-400' };
}

interface AdminUsageResponse {
  usersCount: number;
  studentsCount: number;
  batchesCount: number;
  uploadsCount: number;
  totalUploadMb: number;
  emailsToday: number;
  emailDailyLimit: number;
  emailCapRemaining: number;
  dbSizeMb: number;
  storageProvider: string;
  demoMode: boolean;
}

export function SettingsPage() {
  const { user, refreshUser, logout, theme, toggleTheme } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [formSettings, setFormSettings] = useState<UserSettings>({
    emailReminders: true,
    newSessionAlerts: true,
    soundEnabled: true,
    defaultLanding: '/dashboard',
    timeFormat: '12h',
  });

  // Security password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Confirm dialogs
  const [confirmSignoutAll, setConfirmSignoutAll] = useState(false);
  const [confirmDeleteDemo, setConfirmDeleteDemo] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['my-settings'],
    queryFn: () => apiFetch<SettingsResponse>('/settings'),
  });

  const { data: adminDash } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<{ hasDemoData: boolean }>('/dashboard/admin'),
    enabled: user?.role === 'ADMIN',
  });

  const { data: adminUsage } = useQuery({
    queryKey: ['admin-usage'],
    queryFn: () => apiFetch<AdminUsageResponse>('/admin/usage'),
    enabled: user?.role === 'ADMIN',
  });

  useEffect(() => {
    if (data?.settings) {
      setFormSettings(data.settings);
    }
  }, [data]);

  const hasUnsaved = Boolean(
    data?.settings &&
      (formSettings.emailReminders !== data.settings.emailReminders ||
        formSettings.newSessionAlerts !== data.settings.newSessionAlerts ||
        formSettings.soundEnabled !== data.settings.soundEnabled ||
        formSettings.defaultLanding !== data.settings.defaultLanding ||
        formSettings.timeFormat !== data.settings.timeFormat),
  );

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ settings: UserSettings }>('/settings', {
        method: 'PUT',
        body: JSON.stringify(formSettings),
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['my-settings'] });
      await refreshUser();
      pushToast({
        tag: 'Settings saved',
        title: 'Preferences updated',
        message: 'Your notification and display preferences were saved.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Could not save settings',
        message: err instanceof ApiError ? err.message : 'Please try again',
        variant: 'error',
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      apiFetch('/settings/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      }),
    onSuccess: () => {
      setPwdError(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      pushToast({
        tag: 'Security updated',
        title: 'Password changed',
        message: 'Your password was updated successfully.',
        variant: 'success',
      });
    },
    onError: (err) => {
      const msg = err instanceof ApiError ? err.message : 'Failed to change password';
      setPwdError(msg);
      pushToast({ tag: 'Error', title: 'Password update failed', message: msg, variant: 'error' });
    },
  });

  const signoutAllMutation = useMutation({
    mutationFn: () => apiFetch('/settings/signout-all', { method: 'POST' }),
    onSuccess: async () => {
      setConfirmSignoutAll(false);
      await logout();
      pushToast({
        tag: 'Signed out',
        title: 'Signed out from all devices',
        message: 'Sign in again to continue.',
        variant: 'success',
      });
      navigate('/login');
    },
  });

  const deleteDemoMutation = useMutation({
    mutationFn: () => apiFetch<{ message: string }>('/admin/demo-data', { method: 'DELETE' }),
    onSuccess: (res) => {
      setConfirmDeleteDemo(false);
      queryClient.invalidateQueries();
      pushToast({
        tag: 'Demo cleanup',
        title: 'Demo data deleted',
        message: res.message,
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Failed to delete demo data',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const portalSettingsMutation = useMutation({
    mutationFn: (payload: { allowParallelClasses?: boolean; studentsCanSeeJoinLink?: boolean }) =>
      apiFetch('/settings/portal', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-settings'] });
      queryClient.invalidateQueries({ queryKey: ['student-dashboard'] });
      pushToast({
        tag: 'Portal updated',
        title: 'Academy control saved',
        message: 'Portal setting updated immediately.',
        variant: 'success',
      });
    },
    onError: (err) => {
      pushToast({
        tag: 'Error',
        title: 'Failed to update setting',
        message: err instanceof ApiError ? err.message : 'Try again',
        variant: 'error',
      });
    },
  });

  const uploadAvatarBlob = async (blob: Blob) => {
    const form = new FormData();
    form.append('avatar', new File([blob], 'avatar.webp', { type: 'image/webp' }));
    await apiFetch('/profile/avatar', { method: 'POST', body: form });
    queryClient.invalidateQueries({ queryKey: ['my-settings'] });
    queryClient.invalidateQueries({ queryKey: ['my-profile'] });
    await refreshUser();
    pushToast({
      tag: 'Photo updated',
      title: 'Profile picture updated',
      message: 'Saved privately.',
      variant: 'success',
    });
  };

  const removeAvatar = async () => {
    await apiFetch('/profile/avatar', { method: 'DELETE' });
    queryClient.invalidateQueries({ queryKey: ['my-settings'] });
    queryClient.invalidateQueries({ queryKey: ['my-profile'] });
    await refreshUser();
    pushToast({
      tag: 'Removed',
      title: 'Profile picture removed',
      message: 'Initials avatar restored.',
      variant: 'success',
    });
  };

  if (isLoading) return <PageSkeleton cards={2} />;
  if (isError || !data) {
    return <ErrorState message="Could not load your settings." onRetry={() => refetch()} />;
  }

  const isAdmin = data.account.role === 'ADMIN';
  const strength = passwordStrength(newPassword);

  return (
    <div className={`space-y-6 ${hasUnsaved ? 'pb-28' : 'pb-12'}`}>
      <div>
        <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
          Settings
        </h1>
        <p className="text-xs text-academy-muted mt-1">
          Manage your account, security, notification preferences, and IST display format.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Account + Notifications + Preferences */}
        <div className="lg:col-span-7 space-y-6">
          {/* Account */}
          <div className="academy-card p-6 space-y-5">
            <h2 className="text-base font-bold text-academy-text">Account</h2>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <UserAvatar
                  name={data.account.name}
                  photoUrl={data.account.photoUrl}
                  size="lg"
                />
                <div>
                  <p className="text-sm font-semibold text-academy-text">
                    {data.account.displayName || data.account.name}
                  </p>
                  <p className="text-xs text-academy-muted">{data.account.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-full border border-academy-border bg-academy-bg px-3.5 min-h-[44px] sm:h-9 sm:min-h-0 text-xs font-semibold text-academy-text hover:border-academy-primary">
                  <Camera className="w-3.5 h-3.5 text-academy-accent" />
                  <span>{data.account.photoUrl ? 'Change photo' : 'Upload photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) setCropFile(f);
                    }}
                  />
                </label>
                {data.account.photoUrl && (
                  <Button type="button" variant="secondary" size="sm" withArrow={false} onClick={removeAvatar}>
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              <div className="min-w-0">
                <label htmlFor="settings-name" className="block text-xs text-academy-muted mb-1">
                  Full name
                </label>
                <input
                  id="settings-name"
                  disabled
                  value={data.account.name}
                  className="w-full min-w-0 academy-input min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs truncate opacity-75 cursor-not-allowed"
                />
              </div>
              <div className="min-w-0">
                <label htmlFor="settings-email" className="block text-xs text-academy-muted mb-1">
                  Email
                </label>
                <input
                  id="settings-email"
                  disabled
                  value={data.account.email}
                  className="w-full min-w-0 academy-input min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs truncate opacity-75 cursor-not-allowed"
                />
              </div>
              <div className="min-w-0 sm:col-span-2 xl:col-span-1">
                <label htmlFor="settings-role" className="block text-xs text-academy-muted mb-1">
                  Role
                </label>
                <input
                  id="settings-role"
                  disabled
                  value={formatRoleLabel(data.account.role)}
                  className="w-full min-w-0 academy-input min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs truncate opacity-75 cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="academy-card p-6 space-y-4">
            <h2 className="text-base font-bold text-academy-text">Notifications</h2>

            <label className="flex items-center justify-between gap-4 min-h-[44px] py-1.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-academy-text">
                  {isAdmin ? 'Class reminder emails' : 'Email class reminders'}
                </p>
                <p className="text-xs text-academy-muted">
                  Receive 5-minute-before and live-class emails in IST.
                </p>
              </div>
              <input
                type="checkbox"
                checked={formSettings.emailReminders}
                onChange={(e) =>
                  setFormSettings((s) => ({ ...s, emailReminders: e.target.checked }))
                }
                className="h-4 w-4 shrink-0 accent-academy-primary"
              />
            </label>

            {isAdmin && (
              <label className="flex items-center justify-between gap-4 min-h-[44px] py-1.5 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-academy-text">New-session alerts</p>
                  <p className="text-xs text-academy-muted">
                    Get notified immediately when trainers submit attendance.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={formSettings.newSessionAlerts}
                  onChange={(e) =>
                    setFormSettings((s) => ({ ...s, newSessionAlerts: e.target.checked }))
                  }
                  className="h-4 w-4 shrink-0 accent-academy-primary"
                />
              </label>
            )}

            <label className="flex items-center justify-between gap-4 min-h-[44px] py-1.5 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-academy-text">In-app notification sound</p>
                <p className="text-xs text-academy-muted">
                  Play a subtle chime when live Socket.io alerts arrive.
                </p>
              </div>
              <input
                type="checkbox"
                checked={formSettings.soundEnabled}
                onChange={(e) =>
                  setFormSettings((s) => ({ ...s, soundEnabled: e.target.checked }))
                }
                className="h-4 w-4 shrink-0 accent-academy-primary"
              />
            </label>
          </div>

          {/* Preferences */}
          <div className="academy-card p-6 space-y-4">
            <h2 className="text-base font-bold text-academy-text">Preferences</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-academy-muted mb-1.5">
                  Default landing page
                </label>
                <Select
                  ariaLabel="Default landing page"
                  value={formSettings.defaultLanding}
                  onValueChange={(val) =>
                    setFormSettings((s) => ({ ...s, defaultLanding: val }))
                  }
                  options={[
                    { value: '/dashboard', label: 'Dashboard' },
                    ...(isAdmin
                      ? [
                          { value: '/trainers', label: 'Trainers' },
                          { value: '/batches', label: 'Batches' },
                          { value: '/sessions', label: 'Sessions' },
                        ]
                      : [
                          { value: '/my-classes', label: 'My Classes' },
                          { value: '/profile', label: 'My Profile' },
                        ]),
                    { value: '/curriculum', label: 'Curriculum' },
                    { value: '/notifications', label: 'Notifications' },
                  ]}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-academy-muted mb-1.5">
                  Time format (always IST)
                </label>
                <Select
                  ariaLabel="Time format"
                  value={formSettings.timeFormat}
                  onValueChange={(val) =>
                    setFormSettings((s) => ({
                      ...s,
                      timeFormat: val === '24h' ? '24h' : '12h',
                    }))
                  }
                  options={[
                    { value: '12h', label: '12-hour (5:30 PM IST)' },
                    { value: '24h', label: '24-hour (17:30 IST)' },
                  ]}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-academy-border/50 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-academy-text">Appearance theme</p>
                <p className="text-xs text-academy-muted">
                  Choose Dark (default) or Light mode saved per account on this browser.
                </p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-2 rounded-full border border-academy-border bg-academy-bg px-4 min-h-[44px] sm:min-h-0 sm:h-9 text-xs font-semibold text-academy-text hover:border-academy-primary transition-colors shrink-0"
              >
                {theme === 'dark' ? (
                  <>
                    <Moon className="w-3.5 h-3.5 text-academy-accent" />
                    <span>Dark mode</span>
                  </>
                ) : (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light mode</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Security + Admin Demo Data */}
        <div className="lg:col-span-5 space-y-6">
          <div className="academy-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-academy-accent" />
              <h2 className="text-base font-bold text-academy-text">Security</h2>
            </div>

            {pwdError && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2 text-xs text-red-300">
                {pwdError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                changePasswordMutation.mutate();
              }}
              className="space-y-3"
            >
              <div>
                <label htmlFor="settings-current-password" className="block text-xs text-academy-muted mb-1">
                  Current password <span className="text-red-400">*</span>
                </label>
                <input
                  id="settings-current-password"
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full academy-input min-h-[44px] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="settings-new-password" className="block text-xs text-academy-muted mb-1">
                  New password <span className="text-red-400">*</span>
                </label>
                <input
                  id="settings-new-password"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full academy-input min-h-[44px] px-3.5 text-sm"
                />
                {newPassword && (
                  <div className="mt-2 space-y-1">
                    <div className="h-1.5 rounded-full bg-academy-bg overflow-hidden">
                      <div
                        className={`h-full transition-all ${strength.color}`}
                        style={{ width: `${(strength.score / 4) * 100}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-academy-muted">
                      Strength: <span className="text-academy-text font-semibold">{strength.label}</span> · 8+ chars, upper, lower, number, symbol
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="settings-confirm-password" className="block text-xs text-academy-muted mb-1">
                  Confirm new password <span className="text-red-400">*</span>
                </label>
                <input
                  id="settings-confirm-password"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full academy-input min-h-[44px] px-3.5 text-sm"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={changePasswordMutation.isPending}
                className="w-full"
              >
                {changePasswordMutation.isPending ? 'Updating...' : 'Update password'}
              </Button>
            </form>

            <div className="pt-4 border-t border-academy-border/60">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                withArrow={false}
                onClick={() => setConfirmSignoutAll(true)}
                className="w-full"
              >
                Sign out of all devices
              </Button>
            </div>
          </div>

          {isAdmin && data.portalSettings && (
            <div className="academy-card p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-academy-accent" />
                <h2 className="text-base font-bold text-academy-text">Academy portal controls</h2>
              </div>

              <label className="flex items-center justify-between gap-4 min-h-[44px] py-1.5 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-academy-text">Allow parallel classes</p>
                  <p className="text-xs text-academy-muted">
                    When disabled, overlapping classes are rejected with 409 Conflict across batches.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={data.portalSettings.allowParallelClasses}
                  disabled={portalSettingsMutation.isPending}
                  onChange={(e) =>
                    portalSettingsMutation.mutate({ allowParallelClasses: e.target.checked })
                  }
                  className="h-4 w-4 shrink-0 accent-academy-primary"
                />
              </label>

              <label className="flex items-center justify-between gap-4 min-h-[44px] py-1.5 cursor-pointer">
                <div>
                  <p className="text-sm font-medium text-academy-text">
                    Students can see Join link
                  </p>
                  <p className="text-xs text-academy-muted">
                    Show the live Join Class link button directly on the Student Portal.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={data.portalSettings.studentsCanSeeJoinLink}
                  disabled={portalSettingsMutation.isPending}
                  onChange={(e) =>
                    portalSettingsMutation.mutate({ studentsCanSeeJoinLink: e.target.checked })
                  }
                  className="h-4 w-4 shrink-0 accent-academy-primary"
                />
              </label>
            </div>
          )}

          {isAdmin && adminUsage && (
            <div className="academy-card p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-4 h-4 text-academy-accent" />
                  <h2 className="text-base font-bold text-academy-text">Free-tier usage monitor</h2>
                </div>
                <span className="text-[11px] font-semibold text-academy-muted uppercase">
                  {adminUsage.storageProvider}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                  <span className="text-academy-muted block">Uploads / Storage</span>
                  <span className="text-sm font-bold text-academy-text">
                    {adminUsage.uploadsCount} files · {adminUsage.totalUploadMb} MB
                  </span>
                </div>
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                  <span className="text-academy-muted block">Emails today / cap</span>
                  <span className="text-sm font-bold text-academy-text">
                    {adminUsage.emailsToday} / {adminUsage.emailDailyLimit} ({adminUsage.emailCapRemaining} left)
                  </span>
                </div>
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                  <span className="text-academy-muted block">Database size</span>
                  <span className="text-sm font-bold text-academy-text">
                    {adminUsage.dbSizeMb} MB
                  </span>
                </div>
                <div className="rounded-xl bg-academy-bg/80 border border-academy-border p-3">
                  <span className="text-academy-muted block">Active accounts</span>
                  <span className="text-sm font-bold text-academy-text">
                    {adminUsage.usersCount} users ({adminUsage.studentsCount} students)
                  </span>
                </div>
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="academy-card p-6 space-y-3 border-red-500/20">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-400" />
                <h2 className="text-base font-bold text-academy-text">Demo data</h2>
              </div>
              <p className="text-xs text-academy-muted leading-relaxed">
                Remove seeded demo trainers, courses, batches, sessions, and notifications (
                <code className="text-academy-text">isDemo = true</code>). Real production records
                are never affected.
              </p>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                withArrow={false}
                disabled={adminDash && !adminDash.hasDemoData}
                onClick={() => setConfirmDeleteDemo(true)}
              >
                {adminDash?.hasDemoData === false
                  ? 'No demo data present'
                  : 'Delete all demo data'}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Unsaved Changes Floating Bar */}
      {hasUnsaved && (
        <div className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-popover w-[calc(100%-2rem)] max-w-lg academy-card px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-academy-primary/60 shadow-glow">
          <div className="flex items-center gap-2 text-xs text-academy-text font-medium">
            <Check className="w-4 h-4 text-academy-accent shrink-0" />
            <span>You have unsaved settings changes</span>
          </div>
          <Button
            type="button"
            size="sm"
            disabled={saveSettingsMutation.isPending}
            onClick={() => saveSettingsMutation.mutate()}
            className="w-full sm:w-auto"
          >
            {saveSettingsMutation.isPending ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      )}

      <AvatarCropModal
        file={cropFile}
        onClose={() => setCropFile(null)}
        onSave={uploadAvatarBlob}
      />

      <ConfirmDialog
        open={confirmSignoutAll}
        title="Sign out of all devices?"
        description="This immediately invalidates all active sessions across browsers and devices, including this one."
        confirmLabel="Sign out all"
        isLoading={signoutAllMutation.isPending}
        onCancel={() => setConfirmSignoutAll(false)}
        onConfirm={() => signoutAllMutation.mutate()}
      />

      <ConfirmDialog
        open={confirmDeleteDemo}
        title="Delete all demo data?"
        description="This permanently removes all records flagged isDemo = true (demo users, courses, batches, sessions, notifications). Real accounts and sessions stay untouched."
        confirmLabel="Delete demo data"
        requireText="DELETE DEMO"
        isLoading={deleteDemoMutation.isPending}
        onCancel={() => setConfirmDeleteDemo(false)}
        onConfirm={() => deleteDemoMutation.mutate()}
      />
    </div>
  );
}


import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Check, Copy, Eye, EyeOff, KeyRound } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { getTodayIstDateInput } from '../lib/time';
import { formatPersonLabel } from '../lib/person';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Select } from '../components/Select';
import { DateTimeInput } from '../components/DateTimeInput';

const DESIGNATION_SUGGESTIONS = [
  'AI Trainer',
  'Web Development Trainer',
  'DevOps Trainer',
  'HR',
  'Student Counsellor',
  'Academic Admin',
];

const schema = z.object({
  name: z.string().trim().min(2, 'Full name is required'),
  email: z.string().trim().email('Valid email is required'),
  role: z.enum(['ADMIN', 'EMPLOYEE', 'MAIN_TRAINER', 'TRAINER']),
  designation: z.string().trim().max(80).optional(),
  password: z
    .string()
    .optional()
    .refine(
      (v) =>
        !v ||
        v.trim() === '' ||
        (v.length >= 8 &&
          /[A-Z]/.test(v) &&
          /[a-z]/.test(v) &&
          /[0-9]/.test(v) &&
          /[^A-Za-z0-9]/.test(v)),
      'Password needs 8+ chars with upper, lower, number & special symbol',
    ),
  bio: z.string().trim().max(500).optional(),
  joiningDate: z.string().min(1, 'Joining date is required'),
  batchId: z.string().optional(),
  isDemo: z.boolean().default(false),
});

type FormValues = z.infer<typeof schema>;

interface CreatedResult {
  employee: {
    name: string;
    email: string;
    roleLabel: string;
    hasPassword?: boolean;
  };
  emailPreview: {
    to: string;
    subject: string;
    setPasswordLink: string;
  } | null;
}

function generateStrongPassword(): string {
  const randomDigits = String(Math.floor(1000 + Math.random() * 9000));
  return `Tma#${randomDigits}aB`;
}

export function AddEmployeePage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<CreatedResult | null>(null);
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmDeleteDemo, setConfirmDeleteDemo] = useState(false);
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);

  const { data: tracksData } = useQuery({
    queryKey: ['tracks'],
    queryFn: () => apiFetch<{ tracks: Array<{ id: string; name: string }> }>('/tracks'),
  });

  const { data: batchesData } = useQuery({
    queryKey: ['batches'],
    queryFn: () => apiFetch<{ batches: Array<{ id: string; name: string }> }>('/batches'),
  });

  const { data: dashData } = useQuery({
    queryKey: ['admin-dashboard'],
    queryFn: () => apiFetch<{ hasDemoData: boolean }>('/dashboard/admin'),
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

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      email: '',
      role: 'TRAINER',
      designation: '',
      password: '',
      bio: '',
      joiningDate: getTodayIstDateInput(),
      batchId: '',
      isDemo: false,
    },
  });

  const watchedName = watch('name');
  const watchedRole = watch('role');
  const watchedDesignation = watch('designation');
  const firstName = watchedName?.trim().split(' ')[0] || 'Sneha';
  const roleLabelPreview =
    watchedRole === 'ADMIN'
      ? 'Admin'
      : watchedRole === 'EMPLOYEE'
        ? 'Employee'
        : watchedRole === 'MAIN_TRAINER'
          ? 'Main Trainer'
          : 'Trainer';

  const requiresTrack = watchedRole === 'TRAINER' || watchedRole === 'MAIN_TRAINER';

  const toggleTrack = (id: string) => {
    setSelectedTrackIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const createMutation = useMutation({
    mutationFn: (values: FormValues) => {
      if ((values.role === 'TRAINER' || values.role === 'MAIN_TRAINER') && selectedTrackIds.length === 0) {
        throw new Error('Select at least one track for Trainer or Main Trainer.');
      }
      const trimmedPassword = values.password?.trim() || undefined;
      return apiFetch<CreatedResult>('/employees', {
        method: 'POST',
        body: JSON.stringify({
          ...values,
          designation: values.designation?.trim() || null,
          password: trimmedPassword,
          bio: values.bio?.trim() || null,
          trackIds: selectedTrackIds,
          batchId: values.batchId || null,
        }),
      });
    },
    onSuccess: (res, vars) => {
      setServerError(null);
      setCreated(res);
      setCreatedPassword(vars.password?.trim() || null);
      setCopiedLink(false);
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['employees-directory'] });
      queryClient.invalidateQueries({ queryKey: ['trainers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      pushToast({
        tag: 'Success',
        title: 'Employee added',
        message: res.employee.hasPassword
          ? `${res.employee.email} is active and can sign in immediately.`
          : `Account created for ${res.employee.email}. Share the Set Password link so they can sign in.`,
        variant: 'success',
      });
      reset({
        name: '',
        email: '',
        role: 'TRAINER',
        designation: '',
        password: '',
        bio: '',
        joiningDate: getTodayIstDateInput(),
        batchId: '',
        isDemo: false,
      });
      setSelectedTrackIds([]);
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Failed to create employee';
      setServerError(msg);
      pushToast({ tag: 'Error', title: 'Could not add employee', message: msg, variant: 'error' });
    },
  });

  const adminFirstName = user?.name?.split(' ')[0] || 'Admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[28px] sm:text-[30px] font-bold text-academy-text tracking-tight">
              Add Employee
            </h1>
            <Link
              to="/employees"
              className="text-xs font-semibold text-academy-accent hover:underline"
            >
              View all employees
            </Link>
          </div>
          <p className="text-xs text-academy-muted mt-1">
            The employee gets a welcome email with a link to set a password.
          </p>
        </div>

        {dashData?.hasDemoData && (
          <Button
            type="button"
            variant="destructive"
            size="sm"
            withArrow={false}
            onClick={() => setConfirmDeleteDemo(true)}
          >
            Delete all demo data
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Card */}
        <form
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="lg:col-span-8 min-w-0 academy-card p-5 sm:p-7 space-y-5"
        >
          {serverError && (
            <div role="alert" className="rounded-input bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-300">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Full name <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                placeholder="Sneha Joshi"
                {...register('name')}
                className="w-full academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
              {errors.name && (
                <p className="text-xs text-red-400 mt-1">{errors.name.message}</p>
              )}
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Email <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                placeholder="sneha@themasteracademy.com"
                {...register('email')}
                className="w-full academy-input min-h-[44px] px-4 py-2.5 text-sm"
              />
              {errors.email && (
                <p className="text-xs text-red-400 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Role <span className="text-red-400">*</span>
              </label>
              <Select
                ariaLabel="Role"
                value={watch('role')}
                onValueChange={(val) =>
                  setValue('role', val as FormValues['role'], { shouldValidate: true })
                }
                error={errors.role?.message}
                options={[
                  { value: 'TRAINER', label: 'Trainer' },
                  { value: 'MAIN_TRAINER', label: 'Main Trainer' },
                  { value: 'EMPLOYEE', label: 'Employee (HR / Counsellor)' },
                  { value: 'ADMIN', label: 'Admin' },
                ]}
              />
            </div>

            <div className="min-w-0">
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Joining date <span className="text-red-400">*</span>
              </label>
              <DateTimeInput
                kind="date"
                aria-label="Joining date"
                error={errors.joiningDate?.message}
                {...register('joiningDate')}
              />
            </div>

            <div className="min-w-0 sm:col-span-2">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-academy-muted">
                  Initial login password (recommended for immediate sign-in)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setValue('password', generateStrongPassword(), { shouldValidate: true });
                    setShowPassword(true);
                  }}
                  className="text-[11px] font-semibold text-academy-accent hover:underline"
                >
                  Generate password
                </button>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min 8 chars (upper, lower, number, symbol) — leave blank to send invite link"
                  {...register('password')}
                  className="w-full academy-input min-h-[44px] pl-4 pr-11 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-academy-muted hover:text-academy-text p-1.5"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-red-400 mt-1">{errors.password.message}</p>
              )}
            </div>
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1.5">
              Designation (shown next to name)
            </label>
            <input
              type="text"
              placeholder="e.g. AI Trainer, HR, Academic Admin"
              {...register('designation')}
              className="w-full academy-input min-h-[44px] px-4 py-2.5 text-sm"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {DESIGNATION_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  data-compact-chip="true"
                  onClick={() => setValue('designation', s, { shouldValidate: true })}
                  className="rounded-full border border-academy-border bg-academy-bg/80 px-3 py-1.5 text-xs text-academy-muted hover:text-academy-accent hover:border-academy-primary/60 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1.5">
              Track / Domain {requiresTrack && <span className="text-red-400">*</span>}
            </label>
            <div className="flex flex-wrap gap-2">
              {(tracksData?.tracks || []).map((tr) => {
                const active = selectedTrackIds.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => toggleTrack(tr.id)}
                    className={`rounded-full px-4 min-h-[44px] sm:min-h-[36px] text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-academy-primary/20 border-academy-primary text-academy-text'
                        : 'bg-academy-bg/70 border-academy-border text-academy-muted hover:text-academy-text'
                    }`}
                  >
                    {tr.name}
                  </button>
                );
              })}
            </div>
            {requiresTrack && selectedTrackIds.length === 0 && (
              <p className="text-[11px] text-academy-muted mt-1">
                Trainers can only access batches, students, and materials inside their assigned tracks.
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1.5">
              Short bio (optional)
            </label>
            <textarea
              rows={2}
              placeholder="Teaching focus, experience, or expertise..."
              {...register('bio')}
              className="w-full academy-input px-4 py-2.5 text-sm resize-none"
            />
          </div>

          <div className="min-w-0">
            <label className="block text-xs font-medium text-academy-muted mb-1.5">
              Assign batch (optional)
            </label>
            <Select
              ariaLabel="Assign batch"
              value={watch('batchId') || ''}
              onValueChange={(val) => setValue('batchId', val, { shouldValidate: true })}
              placeholder="Not assigned yet"
              options={[
                { value: '', label: 'Not assigned yet' },
                ...(batchesData?.batches || []).map((b) => ({ value: b.id, label: b.name })),
              ]}
            />
          </div>

          <label className="flex items-center gap-2.5 min-h-[44px] cursor-pointer select-none">
            <input
              type="checkbox"
              {...register('isDemo')}
              className="h-4 w-4 rounded border-academy-border accent-academy-primary"
            />
            <span className="text-xs text-academy-muted">
              Mark as demo account (can be bulk-deleted later)
            </span>
          </label>

          <div className="flex flex-wrap justify-end pt-1">
            <Button
              type="submit"
              disabled={isSubmitting || createMutation.isPending}
              className="w-full sm:w-auto"
            >
              {createMutation.isPending
                ? 'Creating account...'
                : 'Add employee & invite'}
            </Button>
          </div>
        </form>

        {/* Right 3 Preview / Status Cards */}
        <div className="lg:col-span-4 min-w-0 space-y-4">
          <div className="academy-card p-5">
            <p className="text-xs font-medium text-academy-muted">
              {created ? 'Success' : 'Ready'}
            </p>
            <h3 className="text-base font-bold text-academy-text mt-1">
              {created ? 'Employee added' : 'Invite new staff'}
            </h3>
            <p className="text-xs text-academy-muted mt-1 leading-relaxed">
              {created
                ? created.employee.hasPassword
                  ? `${created.employee.email} is active and can sign in immediately with their email & password.`
                  : `Account saved for ${created.employee.email}. Use or copy the Set Password link below so they can sign in.`
                : 'Set an initial password for immediate login, or leave it blank to get a Set Password link.'}
            </p>
          </div>

          <div className="academy-card p-5 space-y-3">
            <p className="text-xs font-medium text-academy-muted">
              {created?.employee.hasPassword ? 'Direct login credentials' : 'Login / invite preview'}
            </p>
            <h3 className="text-base font-bold text-academy-text">
              Welcome to The Master Academy,{' '}
              {created ? created.employee.name.split(' ')[0] : firstName}
            </h3>
            {created?.employee.hasPassword ? (
              <div className="rounded-xl bg-academy-bg/80 border border-emerald-500/30 p-3 text-xs space-y-1">
                <p className="font-semibold text-emerald-300 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Ready to log in immediately
                </p>
                <p className="text-academy-muted">Email: {created.employee.email}</p>
                {createdPassword && (
                  <p className="text-academy-text font-mono">Password: {createdPassword}</p>
                )}
              </div>
            ) : (
              <>
                <p className="text-xs text-academy-muted leading-relaxed">
                  Your{' '}
                  {(created ? created.employee.roleLabel : roleLabelPreview).toLowerCase()} account is
                  ready. Set your password to log in and complete your profile.
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {created?.emailPreview ? (
                    <>
                      <a
                        href={created.emailPreview.setPasswordLink}
                        target="_blank"
                        rel="noreferrer"
                        className="academy-btn-primary h-9 px-4 text-xs inline-flex items-center"
                      >
                        Set password
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          const fullUrl = `${window.location.origin}${created.emailPreview!.setPasswordLink}`;
                          await navigator.clipboard.writeText(fullUrl);
                          setCopiedLink(true);
                          pushToast({
                            tag: 'Copied',
                            title: 'Invite link copied',
                            variant: 'success',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-academy-border text-xs font-semibold text-academy-accent hover:border-academy-primary"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedLink ? 'Copied' : 'Copy link'}
                      </button>
                    </>
                  ) : (
                    <span className="academy-btn-primary h-9 px-5 text-xs opacity-90">
                      Set password
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="academy-card p-5">
            <p className="text-xs font-medium text-academy-muted">Other admins see</p>
            <p className="text-sm text-academy-text/90 mt-1.5">
              {adminFirstName} added{' '}
              {created
                ? created.employee.name
                : formatPersonLabel({
                    name: watchedName.trim() || 'Sneha Joshi',
                    designation: watchedDesignation || null,
                    role: watchedRole,
                  })}{' '}
              as {created ? created.employee.roleLabel : roleLabelPreview}
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteDemo}
        title="Delete all demo data?"
        description="This permanently removes all records marked isDemo = true. Real staff, batches, and sessions remain untouched."
        confirmLabel="Delete demo data"
        requireText="DELETE"
        isLoading={deleteDemoMutation.isPending}
        onCancel={() => setConfirmDeleteDemo(false)}
        onConfirm={() => deleteDemoMutation.mutate()}
      />
    </div>
  );
}

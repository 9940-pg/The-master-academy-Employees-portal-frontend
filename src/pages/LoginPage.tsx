import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown } from 'lucide-react';
import { z } from 'zod';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/Button';

const loginSchema = z.object({
  email: z.string().email('Enter a valid work email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);

  const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';

  useEffect(() => {
    document.title = 'Sign in | The Master Academy';
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  if (user) {
    return <Navigate to={user.settings?.defaultLanding || '/dashboard'} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const loggedIn = await login(values.email, values.password);
      navigate(loggedIn.settings?.defaultLanding || '/dashboard');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to sign in');
    }
  };

  return (
    <div className="min-h-[100dvh] academy-page-bg flex flex-col items-center justify-center px-4 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-[460px] academy-card p-8 sm:p-10 rounded-[22px]">
        <div className="flex justify-center mb-6">
          <BrandLogo size="lg" />
        </div>

        <h1 className="text-[28px] font-bold text-academy-text tracking-tight leading-tight text-center">
          Sign in
        </h1>
        <p className="text-[13px] text-academy-muted mt-1.5 text-center">
          Staff portal for trainers and admins
        </p>

        {serverError && (
          <div
            role="alert"
            className="mt-4 rounded-input bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-300"
          >
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-medium text-academy-muted mb-1.5"
            >
              Work email <span className="text-red-400">*</span>
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="you@themasteracademy.com"
              {...register('email')}
              className="w-full academy-input h-12 px-4 text-sm"
            />
            {errors.email && (
              <p className="text-xs text-red-400 mt-1">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-academy-muted mb-1.5"
            >
              Password <span className="text-red-400">*</span>
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              {...register('password')}
              className="w-full academy-input h-12 px-4 text-sm"
            />
            {errors.password && (
              <p className="text-xs text-red-400 mt-1">{errors.password.message}</p>
            )}
          </div>

          <div className="pt-1">
            <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </div>
        </form>

        <div className="mt-4">
          <Link
            to="/forgot-password"
            className="text-xs text-academy-muted hover:text-academy-accent transition-colors"
          >
            Forgot password?
          </Link>
        </div>

        <div className="mt-5 pt-4 border-t border-academy-border/60 space-y-3">
          <p className="text-xs text-academy-muted leading-relaxed">
            Accounts are created by an admin only. There is no self sign-up.
          </p>

          {isDemoMode && (
            <div>
              <button
                type="button"
                onClick={() => setDemoOpen((o) => !o)}
                aria-expanded={demoOpen}
                className="inline-flex items-center gap-1.5 min-h-[44px] py-2 text-xs font-medium text-academy-accent hover:underline"
              >
                <span>Demo accounts</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#c4b5fd] transition-transform duration-150 ${demoOpen ? 'rotate-180' : ''
                    }`}
                />
              </button>

              {demoOpen && (
                <div className="mt-2.5 rounded-xl bg-academy-bg/80 border border-academy-border p-3 space-y-2 text-[11px] text-academy-muted">
                  <p>
                    Password: <code className="text-academy-text font-semibold">Demo@12345</code>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Admin', email: 'priyanka@demo.local' },
                      { label: 'Employee (HR)', email: 'meera@demo.local' },
                      { label: 'Main Trainer', email: 'rahul@demo.local' },
                      { label: 'Trainer', email: 'sneha@demo.local' },
                      { label: 'Student (Pranit)', email: 'pranit@demo.local' },
                    ].map((d) => (
                      <button
                        key={d.email}
                        type="button"
                        onClick={() => {
                          setValue('email', d.email, { shouldValidate: true });
                          setValue('password', 'Demo@12345', { shouldValidate: true });
                        }}
                        className="rounded-full bg-academy-pill-purpleBg px-2.5 py-1 text-[11px] text-academy-accent hover:text-white"
                      >
                        {d.label}: {d.email}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <p className="mt-6 text-xs text-academy-muted">
        Need help?{' '}
        <a
          href="mailto:admin@themasteracademy.com?subject=Trainer%20Portal%20Access"
          className="text-academy-accent hover:underline"
        >
          Contact admin
        </a>
      </p>
    </div>
  );
}

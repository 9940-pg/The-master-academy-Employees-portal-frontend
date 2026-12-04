import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiFetch, ApiError } from '../lib/api';
import { AuthUser, useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/Button';

const schema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[0-9]/, 'Include a number')
      .regex(/[^A-Za-z0-9]/, 'Include a special character'),
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function SetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const mode = params.get('mode');
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = `${mode === 'reset' ? 'Set new password' : 'Set password'} | The Master Academy`;
  }, [mode]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ user: AuthUser }>('/auth/set-password', {
        method: 'POST',
        body: JSON.stringify({ token, password: values.password }),
      });
      setUser(res.user);
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to set password');
    }
  };

  return (
    <div className="min-h-[100dvh] academy-page-bg flex items-center justify-center p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-[460px] academy-card p-8 sm:p-10 rounded-[22px]">
        <div className="flex justify-center mb-6">
          <BrandLogo size="lg" />
        </div>

        <h1 className="text-[28px] font-bold text-academy-text tracking-tight text-center">
          {mode === 'reset' ? 'Set new password' : 'Set your password'}
        </h1>
        <p className="text-sm text-academy-muted mt-1.5 text-center">
          Use at least 8 characters with uppercase, lowercase, number, and symbol.
        </p>

        {!token ? (
          <div className="mt-6 rounded-input bg-red-500/10 border border-red-500/30 p-4 text-xs text-red-300">
            Missing or invalid password token. Please use the link from your email or contact an admin.
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            {errorMsg && (
              <div className="rounded-input bg-red-500/10 border border-red-500/30 px-4 py-2.5 text-xs text-red-300">
                {errorMsg}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                New password <span className="text-red-400">*</span>
              </label>
              <input
                type="password"
                placeholder="Strong password"
                {...register('password')}
                className="w-full academy-input h-12 px-4 text-sm"
              />
              {errors.password && (
                <p className="text-xs text-red-400 mt-1">{errors.password.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-academy-muted mb-1.5">
                Confirm password <span className="text-red-400">*</span>
              </label>
              <input
                type="password"
                placeholder="Re-enter password"
                {...register('confirmPassword')}
                className="w-full academy-input h-12 px-4 text-sm"
              />
              {errors.confirmPassword && (
                <p className="text-xs text-red-400 mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>
            <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Saving password...' : 'Save password'}
            </Button>
          </form>
        )}

        <div className="mt-6 pt-5 border-t border-academy-border/70">
          <Link to="/login" className="text-xs text-academy-accent hover:underline">
            Back to Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

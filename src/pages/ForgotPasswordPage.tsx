import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { apiFetch, ApiError } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/Button';

const schema = z.object({
  email: z.string().email('Enter a valid work email'),
});

export function ForgotPasswordPage() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Reset password | The Master Academy';
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: { email: string }) => {
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSentMessage(res.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to process request');
    }
  };

  return (
    <div className="min-h-[100dvh] academy-page-bg flex items-center justify-center p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-[460px] academy-card p-8 sm:p-10 rounded-[22px]">
        <div className="flex justify-center mb-6">
          <BrandLogo size="lg" />
        </div>

        <h1 className="text-[28px] font-bold text-academy-text tracking-tight text-center">Reset password</h1>
        <p className="text-sm text-academy-muted mt-1.5 text-center">
          Enter your work email and we will send a password reset link.
        </p>

        {sentMessage ? (
          <div className="mt-6 rounded-input bg-academy-pill-greenBg border border-academy-pill-greenText/30 p-4 text-sm text-academy-pill-greenText">
            {sentMessage}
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
                Work email <span className="text-red-400">*</span>
              </label>
              <input
                type="email"
                placeholder="you@themasteracademy.com"
                {...register('email')}
                className="w-full academy-input h-12 px-4 text-sm"
              />
              {errors.email && (
                <p className="text-xs text-red-400 mt-1">{errors.email.message}</p>
              )}
            </div>
            <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
              {isSubmitting ? 'Sending link...' : 'Send reset link'}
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

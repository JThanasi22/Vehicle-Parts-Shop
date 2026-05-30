import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useI18n } from '@/features/i18n';
import { useAuthStore } from '@/features/auth/store';
import { api, getErrorMessage } from '@/lib/api';
import type { AuthResponse } from '@/types/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell } from './AuthShell';

export function LoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [error, setError] = useState('');

  const schema = z.object({
    email: z.string().email(t('validation.invalidEmail')),
    password: z.string().min(1, t('validation.required')),
  });

  type FormData = z.infer<typeof schema>;

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setError('');
    try {
      const res = await api.post<AuthResponse>('/auth/login', data);
      setAuth(res.data.user, res.data.accessToken, res.data.refreshToken);
      if (res.data.user.role === 'ADMIN' || res.data.user.role === 'OPERATOR') {
        navigate('/admin');
      } else if (res.data.user.role === 'SERVICE') {
        navigate('/admin/appointments');
      } else {
        navigate('/catalog');
      }
    } catch (err) {
      setError(getErrorMessage(err, t('auth.loginError')));
    }
  };

  return (
    <AuthShell
      title={t('auth.loginTitle')}
      footer={
        <p>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="font-medium text-brand-600 hover:underline">{t('nav.register')}</Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input label={t('common.email')} type="email" error={errors.email?.message} {...register('email')} />
        <Input label={t('common.password')} type="password" error={errors.password?.message} {...register('password')} />
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <Button type="submit" loading={isSubmitting} className="w-full">
          {t('auth.loginButton')}
        </Button>
      </form>
      <div className="mt-4 text-center text-sm">
        <Link to="/forgot" className="text-brand-600 hover:underline">{t('auth.forgotLink')}</Link>
      </div>
    </AuthShell>
  );
}

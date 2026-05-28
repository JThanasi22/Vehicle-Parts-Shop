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

export function RegisterPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [error, setError] = useState('');

  const schema = z.object({
    email: z.string().email(t('validation.invalidEmail')),
    password: z.string().min(8, t('auth.passwordMin')),
    firstName: z.string().min(1, t('validation.required')),
    lastName: z.string().min(1, t('validation.required')),
    phone: z.string().optional(),
  });

  type FormData = z.infer<typeof schema>;

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setError('');
    try {
      const res = await api.post<AuthResponse>('/auth/register', data);
      setAuth(res.data.user, res.data.accessToken, res.data.refreshToken);
      navigate('/catalog');
    } catch (err) {
      setError(getErrorMessage(err, t('auth.registerError')));
    }
  };

  return (
    <AuthShell
      title={t('auth.registerTitle')}
      footer={
        <p>
          {t('auth.hasAccount')}{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:underline">{t('nav.login')}</Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('common.firstName')} error={errors.firstName?.message} {...register('firstName')} />
          <Input label={t('common.lastName')} error={errors.lastName?.message} {...register('lastName')} />
        </div>
        <Input label={t('common.email')} type="email" error={errors.email?.message} {...register('email')} />
        <Input label={t('common.phone')} error={errors.phone?.message} {...register('phone')} />
        <Input label={t('common.password')} type="password" error={errors.password?.message} {...register('password')} />
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <Button type="submit" loading={isSubmitting} className="w-full">
          {t('auth.registerButton')}
        </Button>
      </form>
    </AuthShell>
  );
}

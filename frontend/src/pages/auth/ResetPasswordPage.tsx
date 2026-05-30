import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell } from './AuthShell';

export function ResetPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const schema = z
    .object({
      password: z.string().min(8, t('auth.passwordMin')),
      confirm: z.string(),
    })
    .refine((d) => d.password === d.confirm, {
      message: t('auth.passwordMismatch'),
      path: ['confirm'],
    });

  type FormData = z.infer<typeof schema>;

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    if (!token) {
      setError(t('auth.resetInvalidToken'));
      return;
    }
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password: data.password });
      setDone(true);
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(getErrorMessage(err, t('auth.resetError')));
    }
  };

  if (!token) {
    return (
      <AuthShell title={t('auth.resetTitle')} footer={<Link to="/forgot" className="text-brand-600 hover:underline">{t('auth.forgotLink')}</Link>}>
        <p className="text-sm text-red-600">{t('auth.resetInvalidToken')}</p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t('auth.resetTitle')}
      footer={<Link to="/login" className="font-medium text-brand-600 hover:underline">{t('auth.loginButton')}</Link>}
    >
      {done ? (
        <p className="text-sm text-muted">{t('auth.resetSuccess')}</p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label={t('auth.newPassword')} type="password" error={errors.password?.message} {...register('password')} />
          <Input label={t('auth.confirmPassword')} type="password" error={errors.confirm?.message} {...register('confirm')} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <Button type="submit" loading={isSubmitting} className="w-full">
            {t('auth.resetButton')}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

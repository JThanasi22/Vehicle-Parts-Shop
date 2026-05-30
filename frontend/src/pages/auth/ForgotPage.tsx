import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useI18n } from '@/features/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthShell } from './AuthShell';

export function ForgotPage() {
  const { t } = useI18n();
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const schema = z.object({
    email: z.string().email(t('validation.invalidEmail')),
  });

  type FormData = z.infer<typeof schema>;

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: FormData) => {
    setError('');
    try {
      await api.post('/auth/forgot-password', { email: data.email });
      setSubmitted(true);
    } catch (err) {
      setError(getErrorMessage(err, t('common.error')));
    }
  };

  return (
    <AuthShell
      title={t('auth.forgotTitle')}
      footer={<Link to="/login" className="font-medium text-brand-600 hover:underline">{t('common.back')}</Link>}
    >
      {submitted ? (
        <p className="text-sm text-muted">{t('auth.forgotSuccess')}</p>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">{t('auth.forgotHint')}</p>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input label={t('common.email')} type="email" error={errors.email?.message} {...register('email')} />
            {error && <p className="text-sm text-red-600">{error}</p>}
            <Button type="submit" loading={isSubmitting} className="w-full">
              {t('auth.forgotButton')}
            </Button>
          </form>
        </>
      )}
    </AuthShell>
  );
}

import {
  useForm,
  type FieldErrors,
  type FieldValues,
  type Path,
  type UseFormProps,
} from 'react-hook-form';
import { useMemo } from 'react';
import { useI18n } from '@/features/i18n';

export function fieldErrorMessage<T extends FieldValues>(
  errors: FieldErrors<T>,
  name: Path<T>,
  requiredText: string,
): string | undefined {
  const err = errors[name];
  if (!err) return undefined;
  const msg = err.message;
  if (typeof msg === 'string' && msg.length > 0) return msg;
  return requiredText;
}

export function useValidatedForm<T extends FieldValues>(options?: UseFormProps<T>) {
  const { t } = useI18n();
  const requiredText = t('validation.required');
  const form = useForm<T>({
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true,
    ...options,
  });

  const requiredRule = useMemo(
    () => ({ required: requiredText }),
    [requiredText],
  );

  const fieldError = (name: Path<T>) =>
    fieldErrorMessage(form.formState.errors, name, requiredText);

  return {
    ...form,
    requiredRule,
    requiredText,
    fieldError,
  };
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, CheckCircle2, Info, type LucideProps } from 'lucide-react';
import { Button } from './Button';
import { useI18n } from '@/features/i18n';

export type ConfirmVariant = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmOptions {
  /** Heading shown at the top of the dialog. Falls back to a generic title. */
  title?: string;
  /** Body text. Newlines (`\n`) are preserved. */
  message: ReactNode;
  /** Controls the icon and accent colour. Defaults to `danger`. */
  variant?: ConfirmVariant;
  confirmLabel?: string;
  cancelLabel?: string;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Returns a promise-based replacement for `window.confirm`.
 *
 * ```ts
 * const confirm = useConfirm();
 * if (await confirm({ message: '…', variant: 'danger' })) { … }
 * ```
 */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used within a <ConfirmProvider>');
  return ctx;
}

interface VariantConfig {
  icon: ComponentType<LucideProps>;
  iconWrap: string;
  button: 'primary' | 'danger';
}

const variantConfig: Record<ConfirmVariant, VariantConfig> = {
  danger: {
    icon: AlertTriangle,
    iconWrap: 'bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-400',
    button: 'danger',
  },
  warning: {
    icon: AlertTriangle,
    iconWrap: 'bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    button: 'primary',
  },
  info: {
    icon: Info,
    iconWrap: 'bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
    button: 'primary',
  },
  success: {
    icon: CheckCircle2,
    iconWrap: 'bg-green-100 text-green-600 dark:bg-green-500/15 dark:text-green-400',
    button: 'primary',
  },
};

interface ConfirmState extends ConfirmOptions {
  open: boolean;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [state, setState] = useState<ConfirmState>({ open: false, message: '' });
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((options) => {
    setState({ ...options, open: true });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = useCallback((result: boolean) => {
    resolver.current?.(result);
    resolver.current = null;
    setState((s) => ({ ...s, open: false }));
  }, []);

  useEffect(() => {
    if (!state.open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' && e.key !== 'Enter') return;
      // Capture phase + stopImmediatePropagation so an underlying Modal's
      // own Escape handler doesn't also fire and close the parent.
      e.stopImmediatePropagation();
      close(e.key === 'Enter');
    };
    document.addEventListener('keydown', handler, true);
    return () => document.removeEventListener('keydown', handler, true);
  }, [state.open, close]);

  useEffect(() => {
    if (!state.open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [state.open]);

  const variant = state.variant ?? 'danger';
  const cfg = variantConfig[variant];
  const Icon = cfg.icon;

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {state.open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={() => close(false)}
            aria-hidden="true"
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl bg-card shadow-2xl ring-1 ring-black/5 animate-fade-in"
          >
            <div className="flex gap-4 px-6 py-5">
              <span
                className={clsx(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                  cfg.iconWrap,
                )}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 pt-1">
                <h2 id="confirm-title" className="text-lg font-semibold text-fg">
                  {state.title ?? t('common.confirmTitle')}
                </h2>
                <div className="mt-1 whitespace-pre-line break-words text-sm text-muted">
                  {state.message}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-line bg-page px-6 py-4">
              <Button variant="secondary" onClick={() => close(false)}>
                {state.cancelLabel ?? t('common.cancel')}
              </Button>
              <Button variant={cfg.button} onClick={() => close(true)} autoFocus>
                {state.confirmLabel ?? t('common.confirm')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

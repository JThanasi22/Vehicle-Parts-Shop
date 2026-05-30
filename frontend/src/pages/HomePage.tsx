import { Link } from 'react-router-dom';
import { ArrowRight, LayoutDashboard, ShieldCheck, Truck, Wrench } from 'lucide-react';
import { useI18n } from '@/features/i18n';
import { useIsAdmin } from '@/features/auth/store';
import { Button } from '@/components/ui/Button';

export function HomePage() {
  const { t } = useI18n();
  const isAdmin = useIsAdmin();

  const features = [
    { icon: ShieldCheck, text: t('home.feature1') },
    { icon: Truck, text: t('home.feature2') },
    { icon: Wrench, text: t('home.feature3') },
  ];

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 px-4 py-24 text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.4) 0, transparent 40%), radial-gradient(circle at 80% 0%, rgba(255,255,255,0.3) 0, transparent 35%)',
          }}
        />
        <div className="relative mx-auto max-w-4xl text-center">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm font-medium ring-1 ring-white/20">
            <Wrench className="h-4 w-4" />
            {t('appName')}
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{t('welcome')}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-brand-100">{t('welcomeSubtitle')}</p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/catalog">
              <Button variant="secondary" size="lg" className="border-0 text-brand-700 hover:bg-brand-50">
                {t('home.heroCta')}
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            {isAdmin && (
              <Link to="/admin">
                <Button variant="secondary" size="lg" className="border-0 bg-white/20 text-white ring-1 ring-white/30 hover:bg-white/30">
                  <LayoutDashboard className="h-5 w-5" />
                  {t('admin.adminPanelCta')}
                </Button>
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-bold text-fg">{t('home.featuresTitle')}</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.text}
              className="rounded-2xl border border-line bg-card p-6 text-center shadow-card transition-shadow hover:shadow-lift"
            >
              <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
                <feature.icon className="h-6 w-6" />
              </span>
              <p className="text-fg">{feature.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-line bg-gradient-to-br from-brand-50 to-card p-10 text-center shadow-card dark:from-brand-900/30 sm:flex-row sm:text-left">
          <div>
            <h3 className="text-xl font-bold text-fg">{t('home.ctaTitle')}</h3>
            <p className="mt-1 text-muted">{t('home.ctaSubtitle')}</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/catalog">
              <Button size="lg">
                {t('home.ctaButton')}
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link to="/appointments/book">
              <Button variant="secondary" size="lg">
                {t('home.browseService')}
              </Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

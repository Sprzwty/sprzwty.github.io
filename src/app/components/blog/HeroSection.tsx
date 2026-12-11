import { Badge } from '../ui/badge';
import { useI18n } from '../../context/i18n';

export function HeroSection() {
  const { t } = useI18n();
  return (
    <section className="bg-muted py-16 sm:py-24 lg:py-28 2xl:py-32">
      <div className="site-container-editorial flex flex-col items-center text-center gap-5 sm:gap-6">
        <Badge variant="secondary">{t.hero.badge}</Badge>
        <h1
          className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl tracking-tight"
          style={{ color: 'var(--foreground)', lineHeight: '1.12' }}
        >
          {t.hero.title}
        </h1>
        <p
          className="max-w-2xl text-base sm:text-lg lg:text-xl"
          style={{ color: 'var(--muted-foreground)', lineHeight: '1.7' }}
        >
          {t.hero.subtitle}
        </p>
      </div>
    </section>
  );
}

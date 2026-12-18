import { Link } from 'react-router';
import { Button } from '../ui/button';
import { useI18n } from '../../context/i18n';

export function HeroSection() {
  const { t } = useI18n();
  return (
    <section className="border-b border-border">
      <div className="site-container py-8 sm:py-10 flex flex-col sm:flex-row gap-5 sm:gap-8 sm:items-center">
        <img
          src="/assets/profile.webp"
          alt="Wang Tongyu"
          width={80}
          height={80}
          className="size-16 sm:size-20 rounded-full object-cover shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-brand font-medium">{t.about.role}</p>
          <h1 className="mt-1 text-2xl sm:text-3xl tracking-tight text-foreground">Wang Tongyu</h1>
          <p className="mt-2 max-w-xl text-sm sm:text-base text-muted-foreground leading-relaxed">{t.about.bio1}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/articles">{t.nav.articles}</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link to="/life">{t.nav.life}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

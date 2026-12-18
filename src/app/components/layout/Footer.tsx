import { Github, Rss } from 'lucide-react';
import { useI18n } from '../../context/i18n';

export function Footer() {
  const { t } = useI18n();

  return (
    <footer className="border-t border-border">
      <div className="site-container py-8 flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
        <div>
          <p className="text-foreground font-medium">Wang Tongyu</p>
          <p className="mt-1 text-sm text-muted-foreground">{t.footer.tagline}</p>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground">
          <a href="https://github.com/sprzwty" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground">
            <Github className="size-4" />GitHub
          </a>
          <a href="/feed.xml" className="inline-flex items-center gap-1.5 hover:text-foreground">
            <Rss className="size-4" />{t.footer.rss}
          </a>
        </div>
      </div>
      <div className="site-container pb-6 text-sm text-muted-foreground">{t.footer.copyright}</div>
    </footer>
  );
}

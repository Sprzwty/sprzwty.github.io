import { useEffect, useMemo } from 'react';
import { useRouteError } from 'react-router';
import { Button } from '../ui/button';
import { useI18n } from '../../context/i18n';

const RELOAD_KEY = 'chunk-reload-at'; // also used in index.html
const RELOAD_GAP_MS = 10_000;

/** Every deploy renames the page files, so a tab opened before it asks for files that are gone. */
function isMissingPageFile(error: unknown): boolean {
  return error instanceof Error
    && /dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(error.message);
}

/** Not again right after a reload that did not help, and not while offline, where a reload loses the page. */
function shouldReloadFor(error: unknown): boolean {
  const lastReload = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
  return isMissingPageFile(error) && navigator.onLine && Date.now() - lastReload > RELOAD_GAP_MS;
}

export function RouteError() {
  const { t } = useI18n();
  const error = useRouteError();
  const shouldReload = useMemo(() => shouldReloadFor(error), [error]);

  useEffect(() => {
    if (!shouldReload) {
      console.error(error);
      return;
    }
    // The address is already the new page, so one reload fetches it from the new deploy.
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    window.location.reload();
  }, [error, shouldReload]);

  if (shouldReload) return null;
  return (
    <div className="flex flex-col items-center justify-center py-24 sm:py-32 px-6 text-center gap-6">
      <h1 className="text-foreground">{t.pageError.title}</h1>
      <p className="text-muted-foreground">{t.pageError.desc}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button onClick={() => window.location.reload()}>{t.pageError.reload}</Button>
        {/* A plain link, so that this also starts from the current deploy. */}
        <Button asChild variant="outline"><a href="/">{t.notFound.goHome}</a></Button>
      </div>
    </div>
  );
}

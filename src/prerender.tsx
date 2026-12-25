import { renderToStaticMarkup } from 'react-dom/server';
import { createStaticHandler, createStaticRouter, StaticRouterProvider } from 'react-router';
import App from './app/App';
import type { Locale } from './app/context/i18n';
import { routes } from './app/routes';
import { siteConfig } from './app/config/site';

export { localeTranslations as translations } from './app/context/i18n';

const handler = createStaticHandler(routes);

/** One page as HTML. Used by scripts/prerender.mjs during the build, never in the browser. */
export async function renderPage(address: string, locale: Locale): Promise<string> {
  const context = await handler.query(new Request(siteConfig.siteUrl + address));
  if (context instanceof Response) throw new Error('unexpected redirect');
  if (context.errors) throw Object.values(context.errors)[0];
  const router = createStaticRouter(handler.dataRoutes, context);
  return renderToStaticMarkup(
    <App locale={locale}><StaticRouterProvider router={router} context={context} hydrate={false} /></App>,
  );
}

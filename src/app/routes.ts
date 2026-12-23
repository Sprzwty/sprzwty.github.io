import { createBrowserRouter } from 'react-router';
import { RootLayout } from './components/layout/RootLayout';
import { RouteError } from './components/layout/RouteError';

const page = (loader: () => Promise<{ [key: string]: unknown }>, name: string) => ({
  lazy: () => loader().then((module) => ({ Component: module[name] as never })),
});

export const router = createBrowserRouter([
  {
    path: '/',
    Component: RootLayout,
    ErrorBoundary: RouteError,
    // The inner route catches the errors of single pages, so that the menu stays usable. It can't
    // sit on the pages themselves: the router shows nothing at all if the file of a page is missing.
    children: [{ ErrorBoundary: RouteError, children: [
      { index: true, ...page(() => import('./pages/HomePage'), 'HomePage') },
      { path: 'articles', ...page(() => import('./pages/ArticlesPage'), 'ArticlesPage') },
      { path: 'articles/:slug', ...page(() => import('./pages/PostDetailPage'), 'PostDetailPage') },
      { path: 'life', ...page(() => import('./pages/LifePage'), 'LifePage') },
      { path: 'about', ...page(() => import('./pages/AboutPage'), 'AboutPage') },
      { path: 'contact', ...page(() => import('./pages/ContactPage'), 'ContactPage') },
      { path: 'deadlines', ...page(() => import('./pages/DeadlinesPage'), 'DeadlinesPage') },
      { path: 'fitness', ...page(() => import('./pages/FitnessPage'), 'FitnessPage') },
      { path: '*', ...page(() => import('./pages/NotFoundPage'), 'NotFoundPage') },
    ] }],
  },
]);

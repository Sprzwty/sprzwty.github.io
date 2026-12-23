import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import App from './app/App';
import { routes } from './app/routes';
import './styles/index.css';

const router = createBrowserRouter(routes);

function start() {
  createRoot(document.getElementById('root')!).render(<App><RouterProvider router={router} /></App>);
}

// Pages arrive with their text (scripts/prerender.mjs). It stays on screen until the code of the page is here too.
if (router.state.initialized) start();
else {
  const stop = router.subscribe((state) => {
    if (!state.initialized) return;
    stop();
    start();
  });
}

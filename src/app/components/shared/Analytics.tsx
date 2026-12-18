import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { siteConfig } from '../../config/site';

declare global {
  interface Window {
    goatcounter?: {
      count: (vars?: { path?: string; title?: string; event?: boolean }) => void;
    };
  }
}

const SCRIPT_ID = 'goatcounter-script';

/**
 * Privacy-friendly GoatCounter analytics. Counts the path after each navigation.
 * Active only when `VITE_GOATCOUNTER_URL` is configured.
 */
export function Analytics() {
  const { pathname } = useLocation();
  const endpoint = siteConfig.goatcounterUrl;

  useEffect(() => {
    if (!endpoint) return;
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.async = true;
      script.src = 'https://gc.zgo.at/count.js';
      script.setAttribute('data-goatcounter', endpoint);
      script.setAttribute('data-goatcounter-settings', JSON.stringify({ no_onload: true }));
      script.onload = () => {
        window.goatcounter?.count({ path: pathname });
      };
      document.head.appendChild(script);
      return;
    }
    window.goatcounter?.count({ path: pathname });
  }, [endpoint, pathname]);

  return null;
}

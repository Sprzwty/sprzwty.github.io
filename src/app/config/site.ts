/**
 * Site-level optional integrations configured via Vite environment variables
 * (can be set in `.env.local` or GitHub repository Variables in `.github/workflows/deploy.yml`).
 */

import { SITE_URL } from '../lib/pageMeta';

const env = import.meta.env;

export const siteConfig = {
  siteUrl: SITE_URL,
  /**
   * GoatCounter endpoint, e.g. "https://sprzwty.goatcounter.com/count".
   * Free for personal sites: https://www.goatcounter.com/
   */
  goatcounterUrl: (env.VITE_GOATCOUNTER_URL as string | undefined)?.trim() || '',

  /**
   * Giscus comments (backed by GitHub Discussions): https://giscus.app/
   * Comments appear once `repoId` and `categoryId` are provided.
   */
  giscus: {
    repo: ((env.VITE_GISCUS_REPO as string | undefined)?.trim() || 'sprzwty/sprzwty.github.io') as `${string}/${string}`,
    repoId: (env.VITE_GISCUS_REPO_ID as string | undefined)?.trim() || '',
    category: (env.VITE_GISCUS_CATEGORY as string | undefined)?.trim() || 'Announcements',
    categoryId: (env.VITE_GISCUS_CATEGORY_ID as string | undefined)?.trim() || '',
  },
} as const;

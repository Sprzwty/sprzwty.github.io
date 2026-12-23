import { decryptJson, type EncryptedPayload } from '../fitness/crypto.ts';

/**
 * What the passcode unlocks. The token must belong to a Notion integration that is connected to the
 * deadline database and nothing else, because its encrypted form is published with the site.
 */
export interface NotionAccess {
  token: string;
  databaseId: string;
}

/** Written by scripts/encrypt-deadlines-access.mjs; served at BASE_URL + this path. */
export const ACCESS_PUBLIC_PATH = 'deadlines/access.enc.json';

const SESSION_KEY = 'deadlines.access';

export function decryptAccess(payload: EncryptedPayload, passcode: string): Promise<NotionAccess> {
  return decryptJson<NotionAccess>(payload, passcode);
}

/** Stays unlocked across reloads until locked. Browsers also bring it back when a closed tab is reopened. */
export function loadSession(): NotionAccess | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as NotionAccess | null;
  } catch {
    return null;
  }
}

export function saveSession(access: NotionAccess | null): void {
  try {
    if (access) sessionStorage.setItem(SESSION_KEY, JSON.stringify(access));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch { /* storage unavailable: unlocked until the page reloads */ }
}

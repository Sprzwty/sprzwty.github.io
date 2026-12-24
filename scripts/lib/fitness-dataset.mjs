import fs from "node:fs";
import { decryptJson, WrongPasswordError } from "../../src/app/lib/fitness/crypto.ts";

/** Anyone can download the locked file and try passphrases for as long as they like. */
const MIN_PASSWORD_LENGTH = 16;

/**
 * Opens the locked dataset. Right after a change of the passphrase the file is still locked with the
 * old one: `oldPassword` opens it, and `relock` asks the caller to write it again with the new one.
 */
export async function openDataset(file, password, oldPassword) {
  if (!fs.existsSync(file)) return { dataset: { version: 1, updatedAt: "", workouts: [] }, cryptoVersion: 0, relock: false };

  const payload = JSON.parse(fs.readFileSync(file, "utf8"));
  const cryptoVersion = payload.v ?? 1;
  const dataset = await unlock(payload, password);
  if (dataset) return { dataset, cryptoVersion, relock: false };

  if (!oldPassword) {
    throw new Error("FITNESS_PASSWORD does not open the dataset. After a change, set FITNESS_PASSWORD_OLD for one run (docs/NOTION_SYNC.md).");
  }
  if (password.length < MIN_PASSWORD_LENGTH || password !== password.trim()) {
    throw new Error(`The new FITNESS_PASSWORD needs at least ${MIN_PASSWORD_LENGTH} characters, and no space or line break at its ends. Nothing was changed.`);
  }
  const old = await unlock(payload, oldPassword);
  if (!old) throw new Error("Neither FITNESS_PASSWORD nor FITNESS_PASSWORD_OLD opens the dataset. Nothing was changed.");
  return { dataset: old, cryptoVersion, relock: true };
}

async function unlock(payload, password) {
  try {
    return await decryptJson(payload, password);
  } catch (error) {
    if (error instanceof WrongPasswordError) return null;
    throw error;
  }
}

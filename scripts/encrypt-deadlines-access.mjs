#!/usr/bin/env node
/**
 * Encrypts the Notion access of the deadline board with its passcode → public/deadlines/access.enc.json.
 * The browser decrypts it and then talks to Notion directly, so the board is always live.
 *
 * The encrypted file is public. Two checks limit what a cracked passcode could expose: the passcode has a
 * minimum length, and the integration may open nothing outside the deadline page. The second one runs every
 * time, because the integration can be connected to more of the workspace later.
 *
 * Requires env: NOTION_DEADLINES_TOKEN, NOTION_DEADLINES_DATABASE_ID, DEADLINES_PASSCODE
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Client } from "@notionhq/client";
import { ACCESS_PUBLIC_PATH, decryptAccess } from "../src/app/lib/deadlines/access.ts";
import { encryptJson } from "../src/app/lib/fitness/crypto.ts";
import { withNotionRetry } from "./lib/notion-helpers.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ACCESS_PATH = path.join(ROOT, "public", ACCESS_PUBLIC_PATH);
const MIN_PASSCODE_LENGTH = 12;

function fail(message) {
  console.error(`${message}\nSee docs/NOTION_SYNC.md for setup.`);
  process.exit(1);
}

const {
  NOTION_DEADLINES_TOKEN: token,
  NOTION_DEADLINES_DATABASE_ID: databaseId,
  DEADLINES_PASSCODE: passcode,
} = process.env;

if (!token || !databaseId || !passcode) {
  fail("Missing NOTION_DEADLINES_TOKEN, NOTION_DEADLINES_DATABASE_ID or DEADLINES_PASSCODE.");
}
if (passcode.length < MIN_PASSCODE_LENGTH) {
  fail(`DEADLINES_PASSCODE needs at least ${MIN_PASSCODE_LENGTH} characters: the encrypted file is public, so a short one can be guessed offline.`);
}

const notion = new Client({ auth: token });
const bareId = (id) => id.replace(/-/g, "").toLowerCase();

const RETRIEVE = {
  page_id: (id) => notion.pages.retrieve({ page_id: id }),
  database_id: (id) => notion.databases.retrieve({ database_id: id }),
  block_id: (id) => notion.blocks.retrieve({ block_id: id }),
};

/**
 * Counts what the token can open besides the deadline database, its items, and the page that holds it.
 * Other pages under that page are fine; other databases are not. Only counts are reported: CI logs are public.
 */
async function countOutsideScope() {
  const deadlines = await withNotionRetry(() => RETRIEVE.database_id(databaseId), { label: "databases.retrieve" });
  const visible = [];
  let cursor;
  do {
    const page = await withNotionRetry(() => notion.search({ start_cursor: cursor, page_size: 100 }), { label: "search" });
    visible.push(...page.results);
    cursor = page.next_cursor ?? undefined;
  } while (cursor);

  const home = bareId(databaseId);
  // Search is indexed with a delay, so a list without the deadline database says nothing about the rest.
  if (!visible.some((object) => bareId(object.id) === home)) {
    fail("Notion's search does not list the deadline database yet, so the reach of the token cannot be checked. Try again in a few minutes.");
  }

  const parents = new Map([deadlines, ...visible].map((object) => [bareId(object.id), object.parent]));
  const parentOf = async ({ type, [type]: id }) => {
    const key = bareId(id);
    if (!parents.has(key)) {
      const object = await withNotionRetry(() => RETRIEVE[type](id), { label: `${type} parent` }).catch((error) => {
        if (error.code === "object_not_found") return { parent: { type: "not shared" } };
        throw error;
      });
      parents.set(key, object.parent);
    }
    return parents.get(key);
  };
  const isUnder = async (object, id) => {
    for (let parent = object.parent; parent.type in RETRIEVE; parent = await parentOf(parent)) {
      if (bareId(parent[parent.type]) === id) return true;
    }
    return false;
  };

  // The database can sit inside a column or toggle, so go up to the first page.
  let holder = deadlines.parent;
  while (holder.type === "block_id") holder = await parentOf(holder);
  const holderId = holder.type === "page_id" ? bareId(holder.page_id) : null;

  const outside = { page: 0, database: 0 };
  for (const object of visible) {
    const id = bareId(object.id);
    const allowed =
      id === home || id === holderId || (await isUnder(object, home)) ||
      (object.object === "page" && holderId !== null && (await isUnder(object, holderId)));
    if (!allowed) outside[object.object]++;
  }
  return outside;
}

/** Re-encrypting gives a different file every time, so keep the current one while it still matches. */
async function isCurrent() {
  if (!fs.existsSync(ACCESS_PATH)) return false;
  try {
    const access = await decryptAccess(JSON.parse(fs.readFileSync(ACCESS_PATH, "utf8")), passcode);
    return access.token === token && access.databaseId === databaseId;
  } catch {
    return false;
  }
}

const outside = await countOutsideScope();
if (outside.page + outside.database > 0) {
  fs.rmSync(ACCESS_PATH, { force: true });
  fail(
    `The integration behind NOTION_DEADLINES_TOKEN can also open ${outside.database} other database(s) and ${outside.page} page(s) outside the deadline page. ` +
      "Nothing is published until that is fixed. Use a separate integration that is connected only to the deadline page, and keep other databases out of that page. " +
      "If the board was already online, also regenerate the token, because its encrypted copy stays in the git history."
  );
}

if (await isCurrent()) {
  console.log("Deadline access unchanged.");
} else {
  fs.mkdirSync(path.dirname(ACCESS_PATH), { recursive: true });
  fs.writeFileSync(ACCESS_PATH, JSON.stringify(await encryptJson({ token, databaseId }, passcode)));
  console.log(`Wrote ${path.relative(ROOT, ACCESS_PATH)}.`);
}

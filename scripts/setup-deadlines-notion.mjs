#!/usr/bin/env node
/**
 * One-time setup of the Notion database behind the deadline board.
 *
 * Requires env:
 *   NOTION_DEADLINES_TOKEN — secret of an integration that can open the page or database below
 * and one of:
 *   NOTION_DEADLINES_DATABASE_ID     — an existing database: the missing columns are added to it
 *   NOTION_DEADLINES_PARENT_PAGE_ID  — a page: a new "Deadlines" database is created under it
 *
 * Prints the database id; store it as the GitHub secret NOTION_DEADLINES_DATABASE_ID.
 */

import { Client } from "@notionhq/client";
import { DEADLINES_SCHEMA, PROPS, STATUS_NAMES } from "../src/app/lib/deadlines/notion-schema.ts";
import { withNotionRetry } from "./lib/notion-helpers.mjs";

const {
  NOTION_DEADLINES_TOKEN: token,
  NOTION_DEADLINES_DATABASE_ID: databaseId,
  NOTION_DEADLINES_PARENT_PAGE_ID: parentPageId,
} = process.env;

function fail(message) {
  console.error(`${message}\nSee docs/NOTION_SYNC.md for setup.`);
  process.exit(1);
}

if (!token || (!databaseId && !parentPageId)) {
  fail("Missing NOTION_DEADLINES_TOKEN, or NOTION_DEADLINES_DATABASE_ID / NOTION_DEADLINES_PARENT_PAGE_ID.");
}

if (databaseId && parentPageId) {
  fail("Set only one of NOTION_DEADLINES_DATABASE_ID and NOTION_DEADLINES_PARENT_PAGE_ID.");
}

const notion = new Client({ auth: token });

async function createDatabase() {
  const { results } = await withNotionRetry(
    () => notion.blocks.children.list({ block_id: parentPageId, page_size: 100 }),
    { label: "blocks.children.list" }
  );
  const existing = results.find((block) => block.type === "child_database");
  if (existing) {
    fail(`The page already contains the database "${existing.child_database.title}". To use it, set NOTION_DEADLINES_DATABASE_ID=${existing.id} instead of the page ID.`);
  }
  return withNotionRetry(
    () =>
      notion.databases.create({
        parent: { type: "page_id", page_id: parentPageId },
        title: [{ type: "text", text: { content: "Deadlines" } }],
        properties: DEADLINES_SCHEMA,
      }),
    { label: "databases.create Deadlines" }
  );
}

/** Adds what is missing and renames the title column. Existing columns are never converted, because that can lose data. */
async function completeDatabase() {
  const db = await withNotionRetry(() => notion.databases.retrieve({ database_id: databaseId }), { label: "databases.retrieve" }).catch((error) =>
    fail(`Cannot open the database: ${error.message}\nThe ID of the page around a database is not the database's own ID. Set NOTION_DEADLINES_PARENT_PAGE_ID to the page ID instead to look it up.`)
  );
  const typeOf = (schema) => Object.keys(schema)[0];
  const wrong = Object.entries(DEADLINES_SCHEMA)
    .filter(([name, schema]) => db.properties[name] && db.properties[name].type !== typeOf(schema))
    .map(([name, schema]) => `"${name}" is ${db.properties[name].type}, but must be ${typeOf(schema)}`);
  if (wrong.length > 0) {
    fail(`These columns have a type the board cannot use: ${wrong.join("; ")}. Change the type in Notion (check the values afterwards), or rename the column to keep it as it is.`);
  }
  const statuses = db.properties[PROPS.status]?.select.options.map((option) => option.name);
  const missing = Object.values(STATUS_NAMES).filter((name) => statuses && !statuses.includes(name));
  if (missing.length > 0) {
    fail(`"${PROPS.status}" has no option ${missing.map((name) => `"${name}"`).join(", ")} (it has: ${statuses.join(", ") || "none"}). Rename the matching options in Notion, or add them; the board treats every other status as "${STATUS_NAMES.todo}".`);
  }

  const { [PROPS.title]: _title, ...columns } = DEADLINES_SCHEMA;
  const properties = Object.fromEntries(Object.entries(columns).filter(([name]) => !db.properties[name]));
  const currentTitle = Object.values(db.properties).find((p) => p.type === "title").name;
  if (currentTitle !== PROPS.title) properties[currentTitle] = { name: PROPS.title };

  if (Object.keys(properties).length === 0) {
    console.log("All columns are already there.");
    return db;
  }
  console.log(`Adding or renaming: ${Object.keys(properties).join(", ")}`);
  return withNotionRetry(() => notion.databases.update({ database_id: databaseId, properties }), { label: "databases.update" });
}

const db = await (databaseId ? completeDatabase() : createDatabase());
console.log(`NOTION_DEADLINES_DATABASE_ID=${db.id}`);

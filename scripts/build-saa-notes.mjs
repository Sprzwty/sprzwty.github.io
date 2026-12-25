#!/usr/bin/env node
/**
 * Turns the study notes (notion-sync/study/aws-saa-*.md) into public/saa/content/notes.json, so that the study app
 * can review them: chapters to read, the checklist to tick, and the practice scenarios as cards.
 * `npm run build` runs this, so new notes reach the app with the next deploy.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import matter from "gray-matter";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = path.join(ROOT, "public/saa/content/notes.json");
const POSTS = [["iam", "aws-saa-iam.md"], ["vpc", "aws-saa-vpc-routing-and-firewalls.md"], ["compute", "aws-saa-compute.md"]];

const kindOf = (title) => (/^Chapter 0\b/.test(title) || /what's next|open questions/i.test(title) ? "skip" : /checklist/i.test(title) ? "checklist" : /practice scenarios with answers/i.test(title) ? "cards" : "chapter");
const parts = (text, mark) => text.split(new RegExp(`^${mark} `, "m")).slice(1).map((part) => {
  const [title, ...lines] = part.split("\n");
  return { title: title.trim(), body: lines.join("\n").trim() };
});

function pair(area, name, english, chinese) {
  if (english.length !== chinese.length) throw new Error(`${area}: ${english.length} ${name} in English, ${chinese.length} in Chinese`);
  return english.map((en, i) => [en, chinese[i]]);
}

export function readNotes(area, markdown) {
  const { data, content } = matter(markdown);
  const [english, chinese] = content.replace(/\r/g, "").split("---LANG:ZH---").map((text) => text.replace(/^[\s\S]*?---LANG:EN---/, ""));
  if (!chinese) throw new Error(`${area}: no Chinese part`);
  const note = { area, title: [data.title, data.title_zh].map((t) => t.replace(/^.*— /, "")), chapters: [], checklist: [], cards: [] };
  const clean = (title) => title.replace(/^(Chapter \d+|第 \d+ 章) — /, "");
  for (const [en, zh] of pair(area, "chapters", parts(english, "##"), parts(chinese, "##"))) {
    const kind = kindOf(en.title);
    if (kind === "chapter") note.chapters.push({ title: [clean(en.title), clean(zh.title)], body: [en.body, zh.body] });
    if (kind === "checklist") {
      const items = (text) => [...text.matchAll(/^- \[[ x]\] (.+)$/gm)].map((m) => m[1]);
      note.checklist = pair(area, "checklist items", items(en.body), items(zh.body));
    }
    if (kind === "cards") {
      const cards = (text) => [...text.matchAll(/^\*\*\d+\. ([\s\S]+?)\*\*\n([\s\S]+?)(?=\n\*\*\d+\. |$(?![\s\S]))/gm)].map((m) => [m[1].trim(), m[2].trim()]);
      note.cards = pair(area, "scenarios", cards(en.body), cards(zh.body)).map(([a, b], i) => ({ id: `${area}-cn${i + 1}`, q: [a[0], b[0]], a: [a[1], b[1]] }));
    }
  }
  return note;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const notes = POSTS.map(([area, file]) => readNotes(area, fs.readFileSync(path.join(ROOT, "notion-sync/study", file), "utf8")));
    fs.writeFileSync(TARGET, `${JSON.stringify(notes, null, 1)}\n`, "utf8");
    console.log(`Study notes: ${notes.map((n) => `${n.area} ${n.chapters.length} chapters, ${n.checklist.length} checks, ${n.cards.length} cards`).join("; ")}`);
  } catch (error) {
    // The app keeps the notes it has; a slip in one note must not stop the whole site.
    console.warn(`::warning::The study app keeps its old notes. ${error.message}`);
  }
}

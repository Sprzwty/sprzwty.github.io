#!/usr/bin/env node
/**
 * Checks the study content in public/saa/content/. Give area names to check only those:
 * node scripts/check-saa.mjs iam vpc
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/saa/content");
export const AREAS = ["iam", "vpc", "compute", "storage", "db", "resil", "decouple", "security", "cost", "edge"];
export const DOMAINS = ["secure", "resilient", "performance", "cost"];
/** Questions per domain in one mock exam: 30, 26, 24 and 20 percent of 65. */
export const EXAM_PLAN = { secure: 20, resilient: 17, performance: 15, cost: 13 };

export function check(areas = AREAS) {
  const problems = [];
  const ids = new Set();
  const exams = {};
  const counts = {};
  const say = (where, what) => problems.push(`${where}: ${what}`);
  const isText = (t) => Array.isArray(t) && t.length === 2 && t.every((s) => typeof s === "string" && s.trim());
  const text = (where, t) => {
    if (!isText(t)) return say(where, "needs [English, Chinese]");
    if (/[\u4e00-\u9fff]/.test(t[0])) say(where, "Chinese in the English text");
    if (/[<>]/.test(t.join("").replace(/<=|>=|->|(^|\n)> /g, "")) && /<\/?[a-z]/i.test(t.join(""))) say(where, "HTML is not allowed");
  };
  const id = (where, value) => {
    if (typeof value !== "string" || !/^[a-z0-9-]+$/.test(value)) say(where, `bad id ${value}`);
    if (ids.has(value)) say(where, `id ${value} is used twice`);
    ids.add(value);
  };

  for (const area of areas) {
    let data;
    try {
      data = JSON.parse(fs.readFileSync(path.join(DIR, `${area}.json`), "utf8"));
    } catch (error) {
      say(area, error.message);
      continue;
    }
    const lessons = new Set(data.lessons?.map((l) => l.id));
    counts[area] = { lessons: data.lessons.length, cards: data.cards.length, practice: 0, exam: 0 };
    for (const l of data.lessons) {
      const at = `${area}/${l.id}`;
      id(at, l.id);
      for (const key of ["title", "ask", "answer", "body"]) text(`${at}.${key}`, l[key]);
      l.cues?.forEach((c, i) => { text(`${at}.cues[${i}][0]`, c[0]); text(`${at}.cues[${i}][1]`, c[1]); });
      l.traps?.forEach((t, i) => text(`${at}.traps[${i}]`, t));
      if (!l.cues?.length || !l.traps?.length) say(at, "needs cues and traps");
      if (isText(l.body) && l.body[0].split("\n").filter((s) => s.startsWith("|")).length !== l.body[1].split("\n").filter((s) => s.startsWith("|")).length) say(at, "tables differ between the languages");
      if (!data.questions.some((q) => q.lesson === l.id && !q.exam)) say(at, "has no practice question");
      if (!data.cards.some((c) => c.lesson === l.id)) say(at, "has no card");
    }
    for (const c of data.cards) {
      const at = `${area}/${c.id}`;
      id(at, c.id);
      if (!c.id.startsWith(`${area}-c`)) say(at, `card ids start with ${area}-c`);
      if (!lessons.has(c.lesson)) say(at, `unknown lesson ${c.lesson}`);
      text(`${at}.q`, c.q);
      text(`${at}.a`, c.a);
    }
    for (const q of data.questions) {
      const at = `${area}/${q.id}`;
      id(at, q.id);
      if (!q.id.startsWith(`${area}-`) || q.id.startsWith(`${area}-c`)) say(at, `question ids start with ${area}-, but not ${area}-c`);
      if (!lessons.has(q.lesson)) say(at, `unknown lesson ${q.lesson}`);
      if (!DOMAINS.includes(q.domain)) say(at, `unknown domain ${q.domain}`);
      if (![0, 1, 2, 3].includes(q.exam)) say(at, "exam must be 0, 1, 2 or 3");
      if (![1, 2, 3].includes(q.level)) say(at, "level must be 1, 2 or 3");
      text(`${at}.q`, q.q);
      const right = q.options?.filter((o) => o[0] === 1).length;
      const total = q.options?.length;
      if (!(total === 4 && right === 1) && !(total === 5 && right === 2) && !(total === 6 && right === 3)) say(at, `${right} right of ${total} options`);
      if (right > 1 && !/choose (two|three)/i.test(q.q[0])) say(at, "stem must end with (Choose two.) or (Choose three.)");
      q.options?.forEach((o, i) => { text(`${at}.options[${i}]`, o[1]); text(`${at}.options[${i}].why`, o[2]); });
      if (/\boption [A-F]\b/.test(JSON.stringify(q))) say(at, "options are shuffled: don't name them by letter");
      if (q.exam) {
        counts[area].exam += 1;
        exams[q.exam] ??= {};
        exams[q.exam][q.domain] = (exams[q.exam][q.domain] ?? 0) + 1;
      } else counts[area].practice += 1;
    }
  }
  if (areas.length === AREAS.length) {
    for (const exam of [1, 2, 3]) for (const [domain, wanted] of Object.entries(EXAM_PLAN)) {
      const found = exams[exam]?.[domain] ?? 0;
      if (found !== wanted) say(`exam ${exam}`, `${found} ${domain} questions instead of ${wanted}`);
    }
  }
  return { problems, counts, exams };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { problems, counts, exams } = check(process.argv.length > 2 ? process.argv.slice(2) : AREAS);
  console.table(counts);
  console.log("Exam questions per domain:", JSON.stringify(exams));
  problems.slice(0, 40).forEach((p) => console.log(`- ${p}`));
  console.log(problems.length ? `${problems.length} problems` : "Content is fine");
  process.exitCode = problems.length ? 1 : 0;
}

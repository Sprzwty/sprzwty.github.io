#!/usr/bin/env node
/** Checks public/saa/visuals/<area>.json. Give area names to check only those. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { visualProblems } from "../public/saa/visuals.js";
import { AREAS } from "./check-saa.mjs";

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/saa");

export function checkVisuals(areas = AREAS) {
  const problems = [];
  const counts = {};
  for (const area of areas) {
    const read = (folder) => JSON.parse(fs.readFileSync(path.join(DIR, folder, `${area}.json`), "utf8"));
    let visuals;
    try { visuals = read("visuals"); } catch (error) { problems.push(`${area}: ${error.message}`); continue; }
    const lessons = read("content").lessons.map((l) => l.id);
    counts[area] = { lessons: lessons.length, flow: 0, decide: 0, match: 0 };
    for (const id of Object.keys(visuals)) if (!lessons.includes(id)) problems.push(`${area}: unknown lesson ${id}`);
    for (const id of lessons) {
      const list = visuals[id] ?? [];
      if (!list.some((v) => v.type === "flow")) problems.push(`${id}: needs a flow`);
      if (!list.some((v) => v.type === "decide" || v.type === "match")) problems.push(`${id}: needs a decide or match`);
      list.forEach((v, i) => {
        if (v.type in counts[area]) counts[area][v.type] += 1;
        try { visualProblems(v).forEach((p) => problems.push(`${id}[${i}] ${v.type}: ${p}`)); } catch (error) { problems.push(`${id}[${i}]: ${error.message}`); }
      });
    }
  }
  return { problems, counts };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { problems, counts } = checkVisuals(process.argv.length > 2 ? process.argv.slice(2) : AREAS);
  console.table(counts);
  problems.slice(0, 50).forEach((p) => console.log(`- ${p}`));
  console.log(problems.length ? `${problems.length} problems` : "Visuals are fine");
  process.exitCode = problems.length ? 1 : 0;
}

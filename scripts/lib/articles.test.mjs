import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { posts } from "../../src/app/data/posts.ts";
import { hasFormula } from "../../src/app/lib/hasFormula.ts";
import { emitPosts } from "./emit-content.mjs";

test("the sync writes one file per article and removes those of deleted articles", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "articles-"));
  const texts = path.join(root, "src/app/data/post-bodies");
  const post = (slug, text) => ({ id: slug, slug, title: { en: slug }, excerpt: { en: "" }, body: { en: text } });
  try {
    emitPosts([post("first", "One"), post("第二篇", "Two")], root);
    assert.deepEqual(fs.readdirSync(texts).sort(), ["first.json", "第二篇.json"]);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(texts, "first.json"), "utf8")), { body: { en: "One" } });
    emitPosts([post("第二篇", "Two, revised")], root);
    assert.deepEqual(fs.readdirSync(texts), ["第二篇.json"]);
  } finally {
    fs.rmSync(root, { recursive: true });
  }
});

test("every article has a text", () => {
  for (const { slug } of posts) {
    const file = new URL(`../../src/app/data/post-bodies/${encodeURIComponent(slug)}.json`, import.meta.url);
    const { body } = JSON.parse(fs.readFileSync(file, "utf8"));
    assert.ok(Object.values(body).some((text) => text.trim()), slug);
  }
});

test("formulas are recognised, prices and code are not", () => {
  for (const text of ["So $E=mc^2$ holds", "$x$", "$$\n\\sum_i x_i\n$$", "在$x_1$中"]) assert.ok(hasFormula(text), text);
  for (const text of ["It costs $5 or $10", "from $5 to $10.", "US$5 and US$6", "`$HOME/$USER`", "```\n$a$\n```"]) assert.ok(!hasFormula(text), text);
});

import assert from "node:assert/strict";
import test from "node:test";
import { contentLanguage, foreignLanguage } from "../../src/app/lib/localized.ts";
import { writtenLanguages } from "./emit-content.mjs";
import { splitLocalizedMarkdown } from "./notion-helpers.mjs";

test("the language is judged by the share of characters", () => {
  assert.equal(contentLanguage("AWS SAA Notes — VPC Routing and Firewalls"), "en");
  assert.equal(contentLanguage("AWS SAA 学习笔记 — VPC 路由与防火墙"), "zh-CN");
  assert.equal(contentLanguage("摘要与思考- Good writing, with or without an agent"), "zh-CN");
  assert.equal(contentLanguage("ダメ文字：たった1バイトの 0x5C が起こす惨劇"), "ja");
  assert.equal(contentLanguage("最近の生活"), "ja");
  // One Japanese word does not make a Chinese text Japanese.
  assert.equal(contentLanguage("最近回家路上的京都线总是延误，车站的广播说的是「橋桁の確認」"), "zh-CN");
  assert.equal(contentLanguage("2026-12-23"), undefined);
});

test("lists name the language only if it differs from the interface", () => {
  assert.equal(foreignLanguage(["zh"], "en"), "zh");
  assert.equal(foreignLanguage(["zh"], "zh"), undefined);
  assert.equal(foreignLanguage(["zh", "en"], "ja"), "en");
  assert.equal(foreignLanguage(["zh", "en", "ja"], "ja"), undefined);
  assert.equal(foreignLanguage([], "en"), undefined);
});

test("a page is split at its language markers, also when Notion changed them", () => {
  for (const marker of ["---LANG:JA---", "- --LANG:JA---", "—-LANG:JA—-"]) {
    const body = splitLocalizedMarkdown(`---LANG:EN---\n\nHello world\n\n${marker}\n\nこんにちは、世界`);
    assert.deepEqual(body, { en: "Hello world", ja: "こんにちは、世界" }, marker);
    assert.deepEqual(writtenLanguages(body), ["en", "ja"]);
  }
  assert.deepEqual(splitLocalizedMarkdown("上周---LANG:JA---先週"), { en: "上周", ja: "先週" });
});

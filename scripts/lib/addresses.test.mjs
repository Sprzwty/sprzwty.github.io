import assert from "node:assert/strict";
import test from "node:test";
import { keepAddresses } from "./addresses.mjs";
import { slugify } from "./notion-helpers.mjs";

const slugs = (posts, published) => keepAddresses(posts, published).map((post) => post.slug);

test("an article keeps its address when its title changes", () => {
  assert.deepEqual(slugs([{ id: "a", slug: "new-title" }], [{ id: "a", slug: "old-title" }]), ["old-title"]);
});

test("two articles never share an address", () => {
  const published = [{ id: "a", slug: "notes" }];
  assert.deepEqual(slugs([{ id: "b", slug: "notes" }, { id: "c", slug: "notes" }, { id: "a", slug: "other" }], published), ["notes-2", "notes-3", "notes"]);
});

test("the address of a deleted article is free again", () => {
  assert.deepEqual(slugs([{ id: "b", slug: "notes" }], [{ id: "a", slug: "notes" }]), ["notes"]);
});

test("long titles are cut between words", () => {
  assert.equal(slugify("Dame-moji: How One 0x5C Byte Wrecks Your Code"), "dame-moji-how-one-0x5c-byte-wrecks-your-code");
  assert.equal(slugify("Critical thinking when an agent does the work and nobody is there to check it"), "critical-thinking-when-an-agent-does-the-work-and-nobody-is");
  assert.equal(slugify("摘".repeat(80)), "摘".repeat(60));
  assert.equal(slugify("?!"), "untitled");
});

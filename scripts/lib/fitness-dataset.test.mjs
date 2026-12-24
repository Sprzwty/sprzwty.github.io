import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { argon2id } from "@noble/hashes/argon2.js";
import { openDataset } from "./fitness-dataset.mjs";

const OLD = "made-up old passphrase";
const NEW = "made-up new passphrase";
const DATASET = { version: 1, updatedAt: "2026-01-01T00:00:00.000Z", workouts: [{ id: "a", title: "Run" }, { id: "b", title: "Row" }] };

/** Same format as encryptJson() writes, with a much cheaper key so that the tests stay fast. */
async function lockedFile(t, password) {
  const [m, time, p] = [8, 1, 1];
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const raw = argon2id(new TextEncoder().encode(password), salt, { m, t: time, p, dkLen: 32 });
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, gzipSync(JSON.stringify(DATASET)));
  const base64 = (bytes) => Buffer.from(bytes).toString("base64");

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fitness-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "data.enc.json");
  fs.writeFileSync(file, JSON.stringify({ v: 2, kdf: "Argon2id", m, t: time, p, salt: base64(salt), iv: base64(iv), data: base64(data) }));
  return file;
}

test("the current passphrase opens the dataset, with or without an old one", async (t) => {
  const file = await lockedFile(t, NEW);
  for (const old of [undefined, "", OLD]) {
    assert.deepEqual(await openDataset(file, NEW, old), { dataset: DATASET, cryptoVersion: 2, relock: false });
  }
});

test("after a change, the old passphrase opens it and asks for a new lock", async (t) => {
  const file = await lockedFile(t, OLD);
  assert.deepEqual(await openDataset(file, NEW, OLD), { dataset: DATASET, cryptoVersion: 2, relock: true });
});

test("a change that cannot work stops with a reason and leaves the file alone", async (t) => {
  const file = await lockedFile(t, OLD);
  const before = fs.readFileSync(file, "utf8");
  await assert.rejects(openDataset(file, NEW), /set FITNESS_PASSWORD_OLD/);
  await assert.rejects(openDataset(file, NEW, "something else"), /Neither/);
  await assert.rejects(openDataset(file, "too short", OLD), /at least 16 characters/);
  await assert.rejects(openDataset(file, `${NEW}\n`, OLD), /no space or line break/);
  assert.equal(fs.readFileSync(file, "utf8"), before);
});

test("without a file it starts empty", async () => {
  const { dataset, relock } = await openDataset(path.join(os.tmpdir(), "no-such-fitness-file.json"), NEW);
  assert.deepEqual([dataset.workouts, relock], [[], false]);
});

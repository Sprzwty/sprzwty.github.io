import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { readNotes } from "../build-saa-notes.mjs";
import { checkVisuals } from "../check-saa-visuals.mjs";
import { check } from "../check-saa.mjs";
import {
  AREAS, LESSON_ORDER, addDays, areaLevel, buildCourse, dueItems, finishExam, finishLesson, grade, isRight, markdown, newState, overall,
  pickCards, pickPractice, readBackup, readiness, search, startExam, todayPlan, tutorPrompt,
} from "../../public/saa/logic.js";
import { SIMS } from "../../public/saa/sims.js";

const DIR = new URL("../../public/saa/", import.meta.url);
const files = Object.fromEntries(AREAS.map(({ id }) => [id, JSON.parse(fs.readFileSync(new URL(`content/${id}.json`, DIR), "utf8"))]));
const read = (file) => JSON.parse(fs.readFileSync(new URL(file, DIR), "utf8"));
const visuals = Object.fromEntries(AREAS.map(({ id }) => [id, read(`visuals/${id}.json`)]));
const course = buildCourse(files, { notes: read("content/notes.json"), visuals });
const DAY = "2026-12-26";
const area = (id) => AREAS.find((a) => a.id === id);

test("the content is complete, and each mock exam has the real mix of domains", () => {
  assert.deepEqual(check().problems, []);
});

test("every lesson has its place in the recommended order", () => {
  assert.deepEqual([...course.lessons.keys()].filter((id) => !LESSON_ORDER.includes(id)), []);
  assert.deepEqual(LESSON_ORDER.filter((id) => !course.lessons.has(id)), []);
});

test("the offline worker keeps every file the app loads", () => {
  const worker = fs.readFileSync(new URL("sw.js", DIR), "utf8");
  for (const { id } of AREAS) assert.ok(worker.includes(`"${id}"`), id);
  for (const file of fs.readdirSync(DIR)) if (!["content", "visuals", "sw.js", "index.html"].includes(file)) assert.ok(worker.includes(`"${file}"`), file);
});

test("days are counted across months and years", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
});

test("a right answer comes back later each time, a wrong one at once", () => {
  const state = newState(DAY);
  assert.equal(grade(state, "x", 2, DAY).due, addDays(DAY, 3));
  assert.equal(grade(state, "x", 2, addDays(DAY, 3)).due, addDays(DAY, 9));
  const wrong = grade(state, "x", 0, addDays(DAY, 9));
  assert.deepEqual([wrong.due, wrong.b, wrong.ok], [addDays(DAY, 9), 0, 0]);
});

test("a mistake fixed on the same day still counts as wrong until another day", () => {
  const state = newState(DAY);
  grade(state, "x", 0, DAY);
  assert.deepEqual([grade(state, "x", 2, DAY).ok, state.items.x.due], [0, addDays(DAY, 1)]);
  assert.equal(grade(state, "x", 2, addDays(DAY, 1)).ok, 1);
});

test("answering twice on one day doesn't push an item further away", () => {
  const state = newState(DAY);
  grade(state, "x", 2, DAY);
  assert.equal(grade(state, "x", 2, DAY).due, addDays(DAY, 3));
});

test("a right guess comes back the next day", () => {
  assert.equal(grade(newState(DAY), "x", 1, DAY).due, addDays(DAY, 1));
});

test("cards come up the day after their lesson", () => {
  const state = newState(DAY);
  finishLesson(state, "storage-1", DAY);
  assert.equal(dueItems(state, course, DAY).length, 0);
  assert.equal(dueItems(state, course, addDays(DAY, 1)).length, files.storage.cards.filter((c) => c.lesson === "storage-1").length);
});

test("mock questions stay hidden until their exam is over", () => {
  const state = newState(DAY);
  const all = { count: 9999, only: "new", today: DAY };
  assert.ok(pickPractice(state, course, all).every((q) => !q.exam));
  state.exam = startExam(course, 1, state);
  finishExam(state, course, DAY);
  const open = pickPractice(state, course, { ...all, only: "" , area: "iam" });
  assert.ok(open.some((q) => q.exam === 1));
  assert.ok(open.every((q) => [0, 1].includes(q.exam)));
});

/** The same "random" order in every run: a test that fails by chance would stop the site's deploy. */
function sequence(seed) {
  let x = seed;
  return () => { x = (x * 48271) % 2147483647; return x / 2147483647; };
}

/** Plays a learner who is right with the given chance, for a number of days. */
function play(days, isGood, seed = Number(process.env.SAA_SEED ?? 1)) {
  const random = sequence(seed);
  const state = newState(DAY);
  let day = DAY;
  let n = 0;
  const answer = (id) => grade(state, id, isGood(n++) ? 2 : 0, day);
  for (let i = 0; i < days; i += 1, day = addDays(DAY, i)) {
    const plan = todayPlan(state, course, day);
    plan.due.forEach((item) => answer(item.id));
    for (const id of plan.lessons) {
      [...course.questions.values()].filter((q) => q.lesson === id && !q.exam).slice(0, 3).forEach((q) => answer(q.id));
      finishLesson(state, id, day);
    }
    pickPractice(state, course, { count: 20, today: day, random }).forEach((q) => answer(q.id));
    const exam = todayPlan(state, course, day).exam;
    if (exam) {
      state.exam = startExam(course, exam, state, random);
      for (const [id] of state.exam.order) {
        const q = course.questions.get(id);
        state.exam.answers[id] = q.options.flatMap((o, x) => (Boolean(o[0]) === isGood(n) ? [x] : [])).slice(0, q.options.filter((o) => o[0]).length);
        n += 1;
      }
      finishExam(state, course, day);
    }
  }
  return state;
}

test("a strong learner finishes the lessons in time and becomes ready", () => {
  const tenDays = play(Math.ceil(course.lessons.size / 5), (n) => n % 12 !== 0);
  assert.equal(todayPlan(tenDays, course, DAY).lessonsLeft, 0);
  const later = play(24, (n) => n % 12 !== 0);
  assert.equal(later.exams.length, 3);
  assert.deepEqual(readiness(later, course).weak.map((a) => a.id), []);
  assert.equal(readiness(later, course).ready, true);
  assert.equal(overall(later, course), 100);
});

test("a learner who is right half of the time is never called ready", () => {
  const state = play(24, (n) => n % 2 === 0);
  assert.equal(readiness(state, course).ready, false);
  assert.ok(areaLevel(state, course, area("storage")) < 4);
  assert.ok(areaLevel(state, course, area("iam")) <= 3);
});

test("the start matches the tutoring levels", () => {
  assert.equal(overall(newState(DAY), course), 35);
});

test("a choose-two question needs exactly the right two", () => {
  const q = { options: [[1], [0], [1], [0], [0]] };
  assert.equal(isRight(q, [2, 0]), true);
  assert.equal(isRight(q, [0]), false);
  assert.equal(isRight(q, [0, 1]), false);
});

test("a saved copy survives, and other text is refused", () => {
  const state = play(3, () => true);
  assert.deepEqual(readBackup(JSON.stringify(state)), state);
  for (const text of ["", "[]", "{}", '{"v":1}', "null"]) assert.throws(() => readBackup(text));
});

test("lesson text is escaped, and tables and lists become HTML", () => {
  assert.equal(markdown("<img src=x> **a** `b*`"), "<p>&lt;img src=x&gt; <strong>a</strong> <code>b*</code></p>");
  assert.match(markdown("| a | b |\n|---|---|\n| 1 | 2 |"), /<th>a<\/th>.*<td>2<\/td>/);
  assert.equal(markdown("- a\n- b\n\n1. c"), "<ul><li>a</li><li>b</li></ul><ol><li>c</li></ol>");
  for (const lesson of course.lessons.values()) for (const text of lesson.body) assert.doesNotMatch(markdown(text).replace(/<pre.*?<\/pre>|<code>.*?<\/code>/gs, ""), /\*\*|```|(>|^)#+ /, lesson.id);
});

test("the tutor prompt carries the levels and recent mistakes", () => {
  const state = play(2, (n) => n % 3 !== 0);
  const prompt = tutorPrompt(state, course, "tutor", DAY);
  assert.match(prompt, /IAM & access control: \d\/5/);
  assert.match(tutorPrompt(newState(DAY), course, "tutor", DAY), /IAM & access control: 3\/5/);
  assert.match(prompt, /One question per message/);
  assert.ok(prompt.length < 9000, `${prompt.length} characters`);
});

test("the diagrams and exercises are complete and readable", () => {
  assert.deepEqual(checkVisuals().problems, []);
});

/** Runs a simulator with some settings changed. */
const simulate = (name, changes = {}) => SIMS[name].run({ ...SIMS[name].start, ...changes });
const stop = (result) => (result.ok ? null : result.steps.at(-1).at[0]);

test("packets stop where AWS would stop them", () => {
  const visit = (changes) => stop(simulate("packet", changes));
  assert.equal(visit(), null);
  assert.equal(visit({ igw: false }), "Internet gateway");
  assert.equal(visit({ sgOut: false }), null); // a security group is stateful
  assert.equal(visit({ reply: false }), "Network ACL, reply"); // a NACL isn't
  assert.equal(visit({ route: "none" }), "Route table, reply");
  const patch = (changes) => stop(simulate("packet", { trip: "patch", ...changes }));
  assert.equal(patch(), null);
  assert.equal(patch({ sgOut: false }), "Security group, outbound");
  assert.equal(patch({ privateRoute: "igw" }), "Public IP");
  assert.equal(patch({ natRoute: false }), "NAT gateway");
  assert.equal(patch({ igw: false }), "Internet gateway");
  const s3 = (changes) => stop(simulate("packet", { trip: "s3", ...changes }));
  assert.equal(s3({ igw: false, natRoute: false }), null); // an endpoint needs neither
  assert.equal(s3({ endpointPolicy: false }), "Endpoint policy");
  assert.equal(s3({ s3Route: "nat", igw: false }), "Internet gateway");
});

test("policies are judged as AWS judges them", () => {
  const ok = (changes) => simulate("policy", changes).ok;
  assert.equal(ok(), true);
  assert.equal(ok({ deny: true, resource: true }), false);
  assert.equal(ok({ identity: false }), false); // an SCP never grants
  assert.equal(ok({ identity: false, resource: true }), true);
  assert.equal(ok({ account: "cross" }), false);
  assert.equal(ok({ account: "cross", resource: true }), true);
  assert.equal(ok({ scp: false, resource: true }), false);
  assert.equal(ok({ boundary: "lacks" }), false);
});

test("the other simulators agree with the lessons", () => {
  assert.equal(simulate("scaling", { crash: true }).serving, 3);
  assert.equal(simulate("scaling", { crash: true, check: "ELB" }).serving, 4);
  assert.equal(simulate("scaling", { load: 20 }).count, 2);
  const s3 = (changes) => simulate("storageClass", changes).name;
  assert.equal(s3({ keep: "short", read: "rare" }), "S3 Standard");
  assert.equal(s3({ read: "unknown" }), "S3 Intelligent-Tiering");
  assert.equal(s3({ copy: true }), "S3 One Zone-IA");
  assert.equal(s3({ read: "rare" }), "S3 Glacier Instant Retrieval");
  assert.equal(s3({ read: "rare", wait: "halfday" }), "S3 Glacier Deep Archive");
  assert.equal(s3({ read: "rare", wait: "halfday", keep: "half" }), "S3 Glacier Flexible Retrieval");
  assert.equal(simulate("recovery", { rpo: "1", rto: "2" }).index, 2);
  assert.equal(simulate("queue").tries.length, 1);
  assert.equal(simulate("queue", { work: 50 }).twice, true);
  assert.equal(simulate("queue", { crash: "first" }).done, 50);
  assert.equal(simulate("queue", { crash: "always" }).dead, 90);
  assert.equal(simulate("purchase").best, 4);
  assert.equal(Math.round(simulate("transfer").days), 12);
});

test("every setting of every simulator gives a readable answer in both languages", () => {
  for (const [name, sim] of Object.entries(SIMS)) {
    for (const lesson of sim.lessons) assert.ok(course.lessons.has(lesson), lesson);
    const seen = new Set();
    const visit = (state, depth) => {
      const key = JSON.stringify(state);
      if (seen.has(key) || depth > 3) return;
      seen.add(key);
      for (const lang of [0, 1]) assert.doesNotMatch(sim.show(state, sim.run(state), lang), /undefined|NaN|Infinity|null/, `${name} ${key}`);
      for (const c of sim.controls(state)) for (const value of c.type === "switch" ? [true, false] : c.type === "choice" ? c.options.map((o) => o[0]) : [c.min, c.max]) visit({ ...state, [c.id]: value }, depth + 1);
    };
    visit(sim.start, 0);
  }
});

test("earlier topics can be reviewed from the first day, and don't crowd the schedule", () => {
  const state = newState(DAY);
  const cards = pickCards(state, course, { count: 999 });
  assert.ok(cards.some((c) => c.note) && cards.some((c) => c.lesson === "iam-1") && !cards.some((c) => c.lesson === "storage-1"));
  assert.ok(pickPractice(state, course, { today: DAY }).length === 10);
  assert.equal(dueItems(state, course, addDays(DAY, 5)).length, 0);
  grade(state, "iam-cn1", 2, DAY);
  assert.deepEqual(dueItems(state, course, addDays(DAY, 3)).map((i) => i.id), ["iam-cn1"]);
});

test("the notes come over whole, in both languages", () => {
  assert.deepEqual(course.notes.map((n) => n.area), ["iam", "vpc", "compute"]);
  for (const n of course.notes) {
    assert.ok(n.chapters.length > 4 && n.checklist.length > 5, n.area);
    for (const c of n.chapters) for (const text of c.body) assert.ok(text.length > 40 && !/LANG:|\*\*/.test(markdown(text).replace(/<(pre|code).*?<\/\1>/gs, "")), c.title[0]);
  }
  assert.throws(() => readNotes("x", "---\ntitle: a\ntitle_zh: b\n---\n---LANG:EN---\n## Chapter 1 — A\ntext\n---LANG:ZH---\n"));
});

test("the search finds words in both languages", () => {
  assert.equal(search(course, "nat gateway").lessons[0].id.split("-")[0], "vpc");
  assert.ok(search(course, "死信").cues.length + search(course, "死信").lessons.length > 0);
  assert.deepEqual(search(course, "qqzzx"), { cues: [], lessons: [], chapters: [] });
});

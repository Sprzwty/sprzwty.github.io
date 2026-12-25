import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { check } from "../check-saa.mjs";
import {
  AREAS, LESSON_ORDER, addDays, areaLevel, buildCourse, dueItems, finishExam, finishLesson, grade, isRight, markdown, newState, overall,
  pickPractice, readBackup, readiness, startExam, todayPlan, tutorPrompt,
} from "../../public/saa/logic.js";

const DIR = new URL("../../public/saa/", import.meta.url);
const files = Object.fromEntries(AREAS.map(({ id }) => [id, JSON.parse(fs.readFileSync(new URL(`content/${id}.json`, DIR), "utf8"))]));
const course = buildCourse(files);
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
  for (const file of fs.readdirSync(DIR)) if (!["content", "sw.js", "index.html"].includes(file)) assert.ok(worker.includes(`"${file}"`), file);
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

/** Plays a learner who is right with the given chance, for a number of days. */
function play(days, isGood) {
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
    pickPractice(state, course, { count: 20, today: day }).forEach((q) => answer(q.id));
    const exam = todayPlan(state, course, day).exam;
    if (exam) {
      state.exam = startExam(course, exam, state);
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
  assert.match(prompt, /IAM & access control: 3\/5/);
  assert.match(prompt, /One question per message/);
  assert.ok(prompt.length < 9000, `${prompt.length} characters`);
});

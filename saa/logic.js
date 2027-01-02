/** The study rules, without any page code, so that Node can test them (scripts/lib/saa.test.mjs). */

export const AREAS = [
  // start: the level reached in tutoring by 2026-12-24
  { id: "iam", name: ["IAM & access control", "IAM 与访问控制"], start: 3 },
  { id: "vpc", name: ["VPC networking", "VPC 网络"], start: 2 },
  { id: "compute", name: ["Compute & scaling", "计算与伸缩"], start: 3 },
  { id: "storage", name: ["Storage", "存储"], start: 1 },
  { id: "db", name: ["Databases & analytics", "数据库与分析"], start: 1 },
  { id: "resil", name: ["Resilience & DR", "韧性与灾难恢复"], start: 1 },
  { id: "decouple", name: ["Decoupling & integration", "解耦与集成"], start: 1 },
  { id: "security", name: ["Data protection & security", "数据保护与安全"], start: 1 },
  { id: "cost", name: ["Cost optimization", "成本优化"], start: 1 },
  { id: "edge", name: ["Edge, hybrid & migration", "边缘、混合云与迁移"], start: 0 },
];

export const DOMAINS = {
  secure: ["Secure architectures", "安全架构"],
  resilient: ["Resilient architectures", "弹性架构"],
  performance: ["High-performing architectures", "高性能架构"],
  cost: ["Cost-optimized architectures", "成本优化架构"],
};

export const TARGET = 4;
export const SAFE_SCORE = 80;
export const EXAM_SECONDS = 130 * 60;

/** The new and heavy areas come first; what the learner knows best comes last. */
export const LESSON_ORDER = [
  "storage-1", "storage-2", "storage-3", "storage-4", "storage-5",
  "db-1", "db-2", "db-3", "db-4",
  "resil-1", "resil-2", "resil-3",
  "vpc-1", "vpc-2", "vpc-3",
  "decouple-1", "decouple-2", "decouple-3",
  "security-1", "security-2",
  "compute-1", "compute-3", "compute-4", "compute-5", "compute-6",
  "iam-1", "iam-2", "iam-3", "iam-4",
  "edge-1", "edge-2", "edge-3",
  "security-3", "security-4", "security-5",
  "decouple-4", "decouple-5",
  "cost-1", "cost-2", "cost-3", "cost-4",
  "db-5", "db-6", "resil-4", "resil-5",
  "vpc-4", "vpc-5", "edge-4", "edge-5", "edge-6", "compute-2",
];

/** How many of the latest attempts decide a level. */
const RECENT = 30;

/** Lessons whose topic the tutoring covered before this app existed. They can be reviewed from the first day. */
export const EARLIER = ["iam-1", "iam-2", "iam-3", "vpc-1", "vpc-2", "vpc-3", "vpc-4", "compute-3", "compute-4", "cost-1"];

/** Days until an item comes back, by box. Short at first: the whole course fits in a few weeks. */
const INTERVALS = [0, 1, 3, 6, 12, 25];

export function newState(today) {
  return { v: 1, lang: 0, perDay: 5, start: today, lessons: {}, items: {}, days: {}, log: {}, ticks: {}, exam: null, exams: [], backup: null };
}

export function dayOf(date = new Date()) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function addDays(day, count) {
  const [y, m, d] = day.split("-").map(Number);
  return dayOf(new Date(y, m - 1, d + count, 12));
}

export function daysBetween(from, to) {
  const at = (day) => { const [y, m, d] = day.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((at(to) - at(from)) / 86400000);
}

/**
 * Records one answer. grade: 2 = right and sure (or recalled), 1 = right but unsure (or half recalled), 0 = wrong.
 * Getting something right on the day it was wrong is short-term memory, so it doesn't count yet.
 */
export function grade(state, id, result, today) {
  const old = state.items[id];
  const item = old ? { ...old } : { b: 0, n: 0, ok: 0, first: result > 0 ? 1 : 0 };
  const failedToday = old && old.day === today && !old.ok;
  const seenToday = old && old.day === today;
  if (result === 0) {
    item.b = 0;
    item.ok = 0;
    item.due = today;
  } else if (failedToday) {
    item.due = addDays(today, 1);
  } else {
    if (result === 1) item.b = 1;
    else if (!seenToday) item.b = Math.min(old ? item.b + 1 : 2, INTERVALS.length - 1);
    item.ok = 1;
    item.due = addDays(today, INTERVALS[item.b]);
  }
  item.sure = result === 1 ? 0 : 1;
  // The latest attempts per area, once per question and day. Looking only at how each question stands now
  // would flatter a guesser: wrong questions return until they happen to be right.
  const [area, number] = id.split("-");
  if (!seenToday && !number?.startsWith("c")) (state.log ??= {})[area] = ((state.log[area] ?? "") + (result ? 1 : 0)).slice(-RECENT);
  item.n += 1;
  item.day = today;
  state.items[id] = item;
  const day = (state.days[today] ??= { a: 0, r: 0, l: 0 });
  day.a += 1;
  if (result > 0) day.r += 1;
  return item;
}

export function finishLesson(state, id, today) {
  if (state.lessons[id]?.done) return;
  state.lessons[id] = { ...state.lessons[id], done: today };
  (state.days[today] ??= { a: 0, r: 0, l: 0 }).l += 1;
}

export function buildCourse(files, { notes = [], visuals = {} } = {}) {
  const course = { lessons: new Map(), cards: new Map(), questions: new Map() };
  for (const [area, file] of Object.entries(files)) {
    for (const lesson of file.lessons) course.lessons.set(lesson.id, { ...lesson, area });
    for (const card of file.cards) course.cards.set(card.id, { ...card, area });
    for (const question of file.questions) course.questions.set(question.id, { ...question, area });
  }
  for (const note of notes) for (const card of note.cards) course.cards.set(card.id, { ...card, area: note.area, note: true });
  course.notes = notes;
  course.visuals = Object.assign({}, ...Object.values(visuals));
  const known = LESSON_ORDER.filter((id) => course.lessons.has(id));
  course.order = [...known, ...[...course.lessons.keys()].filter((id) => !known.includes(id))];
  return course;
}

export const isLearned = (state, lesson) => Boolean(state.lessons[lesson]?.done) || EARLIER.includes(lesson);

/** Mock questions stay out of practice until their exam is finished. */
export function isOpen(state, question) {
  return !question.exam || state.exams.some((e) => e.no === question.exam);
}

/** Everything that is due: cards of finished lessons and questions answered before, longest overdue first. */
export function dueItems(state, course, today) {
  const due = [];
  for (const card of course.cards.values()) {
    const learned = state.lessons[card.lesson]?.done;
    // Cards of earlier topics join the schedule once they were answered in the review area.
    const at = state.items[card.id]?.due ?? (learned && addDays(learned, 1));
    if (at && at <= today) due.push({ kind: "card", id: card.id, at });
  }
  for (const question of course.questions.values()) {
    const at = state.items[question.id]?.due;
    if (at && at <= today && isOpen(state, question)) due.push({ kind: "question", id: question.id, at });
  }
  return due.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

export function shuffle(list, random = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Weak spots first: wrong, then unsure, then unseen, then the ones known longest ago. */
export function pickPractice(state, course, { area = "", count = 10, only = "", today, random = Math.random }) {
  const rank = (q) => {
    const item = state.items[q.id];
    if (!item) return 2;
    if (!item.ok) return item.day === today ? 3 : 0;
    if (!item.sure) return 1;
    return 4 + item.b;
  };
  const pool = [...course.questions.values()].filter((q) => (
    isOpen(state, q)
    && (!area || q.area === area)
    && (only !== "new" || !state.items[q.id])
    && (only !== "wrong" || (state.items[q.id] && (!state.items[q.id].ok || !state.items[q.id].sure)))
    // A mixed round asks only about what was taught, unless an area was chosen on purpose.
    && (area || only || isLearned(state, q.lesson))
  ));
  return shuffle(pool, random).sort((a, b) => rank(a) - rank(b)).slice(0, count);
}

/** Cards for a free review at any time: what was learned here or before, weakest first. */
export function pickCards(state, course, { area = "", count = 20, random = Math.random }) {
  const rank = (c) => { const item = state.items[c.id]; return item ? (item.ok ? 2 + item.b : 0) : 1; };
  const pool = [...course.cards.values()].filter((c) => (!area || c.area === area) && (c.note || isLearned(state, c.lesson)));
  return shuffle(pool, random).sort((a, b) => rank(a) - rank(b)).slice(0, count);
}

/** Finds a word in the lessons, the notes and the exam cues, in both languages. */
export function search(course, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (...texts) => { const all = texts.flat(3).join("\n").toLowerCase(); return words.every((w) => all.includes(w)); };
  const lessons = [...course.lessons.values()];
  return {
    cues: lessons.flatMap((l) => l.cues.filter((c) => has(c)).map((c) => ({ lesson: l, cue: c }))),
    lessons: lessons.filter((l) => has(l.title, l.body, l.traps, l.answer)).sort((a, b) => has(b.title) - has(a.title)),
    chapters: course.notes.flatMap((n) => n.chapters.map((c, i) => ({ area: n.area, i, chapter: c })).filter(({ chapter }) => has(chapter.title, chapter.body))),
  };
}

export function areaStats(state, course, area) {
  const lessons = [...course.lessons.values()].filter((l) => l.area === area.id);
  const cards = [...course.cards.values()].filter((c) => c.area === area.id && !c.note);
  const answered = [...course.questions.values()].filter((q) => q.area === area.id && state.items[q.id])
    .map((q) => ({ ...state.items[q.id], hard: q.level === 3 }));
  const recent = [...(state.log?.[area.id] ?? "")];
  const recalled = cards.filter((c) => state.items[c.id]?.ok && state.items[c.id].b >= 2).length;
  const done = lessons.filter((l) => state.lessons[l.id]?.done).length;
  return {
    lessons: lessons.length, done, answered: answered.length,
    accuracy: recent.length ? recent.filter((x) => x === "1").length / recent.length : null,
    hardRight: answered.filter((i) => i.hard && i.ok).length,
    cards: cards.length, recalled,
  };
}

/**
 * The tutoring levels, from evidence: 3 needs lessons and correct answers, 4 also needs facts recalled
 * without help on different days. Weak answers take a level away again.
 */
export function areaLevel(state, course, area) {
  const s = areaStats(state, course, area);
  const read = s.lessons ? s.done / s.lessons : 0;
  const recall = s.cards ? s.recalled / s.cards : 0;
  let level = Math.min(area.start, 1);
  if (read > 0) level = 1;
  if (read >= 0.4) level = 2;
  if (read >= 0.7 && s.answered >= 8 && s.accuracy >= 0.65) level = 3;
  if (read === 1 && s.answered >= 14 && s.accuracy >= 0.8 && recall >= 0.6) level = 4;
  if (read === 1 && s.answered >= 20 && s.accuracy >= 0.9 && recall >= 0.9 && s.hardRight >= 4) level = 5;
  const weak = s.answered >= 8 && s.accuracy < 0.6;
  return Math.max(level, weak ? Math.max(Math.min(area.start, 1), area.start - 1) : area.start);
}

export function overall(state, course) {
  const sum = AREAS.reduce((total, area) => total + Math.min(TARGET, areaLevel(state, course, area)), 0);
  return Math.round((sum / (AREAS.length * TARGET)) * 100);
}

export function nextLessons(state, course) {
  return course.order.filter((id) => !state.lessons[id]?.done);
}

/** What to do today, in order. */
export function todayPlan(state, course, today) {
  const due = dueItems(state, course, today);
  const open = nextLessons(state, course);
  const doneToday = state.days[today]?.l ?? 0;
  const lessons = open.slice(0, Math.max(0, state.perDay - doneToday));
  const freshExams = [1, 2, 3].filter((no) => !state.exams.some((e) => e.no === no));
  const last = state.exams.at(-1);
  return {
    due, lessons, doneToday,
    lessonsLeft: open.length,
    daysLeft: Math.ceil(open.length / state.perDay),
    dayNumber: daysBetween(state.start, today) + 1,
    // One mock exam a day at most, and the mistakes of the last one first.
    exam: open.length === 0 && freshExams.length && last?.date !== today && due.length < 15 ? freshExams[0] : null,
  };
}

export function readiness(state, course) {
  const weak = AREAS.filter((area) => areaLevel(state, course, area) < TARGET);
  const fresh = state.exams.filter((e) => !e.repeat);
  const good = fresh.filter((e) => e.percent >= SAFE_SCORE).length;
  return { weak, good, taken: fresh.length, ready: weak.length === 0 && good >= 2 };
}

export function startExam(course, no, state, random = Math.random) {
  const questions = shuffle([...course.questions.values()].filter((q) => q.exam === no), random);
  return {
    no, left: EXAM_SECONDS, i: 0, answers: {}, flags: {},
    repeat: state.exams.some((e) => e.no === no),
    order: questions.map((q) => [q.id, shuffle(q.options.map((_, i) => i), random)]),
  };
}

export function isRight(question, picked) {
  const right = question.options.flatMap((o, i) => (o[0] ? [i] : []));
  return picked.length === right.length && right.every((i) => picked.includes(i));
}

/** Closes the running exam, records the result, and sends the answers into the review queue. */
export function finishExam(state, course, today) {
  const exam = state.exam;
  const domains = {};
  const areas = {};
  const wrong = [];
  let score = 0;
  for (const [id] of exam.order) {
    const q = course.questions.get(id);
    const ok = isRight(q, exam.answers[id] ?? []);
    for (const [group, key] of [[domains, q.domain], [areas, q.area]]) {
      group[key] ??= [0, 0];
      group[key][1] += 1;
      if (ok) group[key][0] += 1;
    }
    if (ok) score += 1;
    else wrong.push(id);
    grade(state, id, ok ? (exam.flags[id] ? 1 : 2) : 0, today);
  }
  const total = exam.order.length;
  const result = {
    no: exam.no, date: today, repeat: exam.repeat, score, total, percent: Math.round((score / total) * 100),
    used: EXAM_SECONDS - exam.left, domains, areas, wrong, answers: exam.answers,
  };
  state.exams.push(result);
  state.exam = null;
  return result;
}

/** Accepts a saved text; throws when it isn't one of ours. */
export function readBackup(text) {
  const data = JSON.parse(text);
  const isMap = (value) => value && typeof value === "object" && !Array.isArray(value);
  if (data?.v !== 1 || !["lessons", "items", "days"].every((key) => isMap(data[key])) || !Array.isArray(data.exams)) throw new Error("not a backup");
  return { ...newState(data.start ?? dayOf()), ...data };
}

/** A prompt that lets any AI chat continue the tutoring, with the learner's real state. */
export function tutorPrompt(state, course, mode, today) {
  const map = AREAS.map((area) => {
    const s = areaStats(state, course, area);
    const accuracy = s.accuracy === null ? "no answers yet" : `${Math.round(s.accuracy * 100)}% right of ${s.answered}`;
    return `- ${area.name[0]}: ${areaLevel(state, course, area)}/5 (lessons ${s.done}/${s.lessons}, ${accuracy})`;
  }).join("\n");
  const missed = [...course.questions.values()]
    .filter((q) => state.items[q.id] && (!state.items[q.id].ok || !state.items[q.id].sure))
    .sort((a, b) => (state.items[a.id].day < state.items[b.id].day ? 1 : -1)).slice(0, 12)
    .map((q) => `- [${course.lessons.get(q.lesson)?.title[0]}] ${q.options.filter((o) => o[0]).map((o) => o[2][0]).join(" ")}`).join("\n");
  const done = course.order.filter((id) => state.lessons[id]?.done).map((id) => course.lessons.get(id).title[0]);
  const next = nextLessons(state, course).slice(0, 5).map((id) => course.lessons.get(id).title[0]);
  const head = `I'm studying for the AWS Certified Solutions Architect - Associate exam (SAA-C03). Today is ${today}. I'm an engineer with good architectural instincts and weak AWS vocabulary. ${state.lang ? "Answer in Simplified Chinese and keep AWS service names in English." : "Answer in English."}

My levels (0 unaware, 1 heard of it, 2 can follow, 3 can do with help, 4 can do on my own, 5 can teach it; target 4 everywhere):
${map}

Lessons finished: ${done.join("; ") || "none yet"}
Next lessons: ${next.join("; ") || "all finished"}

Points I recently got wrong or wasn't sure about:
${missed || "- none recorded yet"}

Mistakes I repeat: treating the Internet Gateway as one-way or not on the path (it is two-way, and every internet packet passes it); using NAT for inbound traffic; forgetting the trust policy of a cross-account role; thinking an SCP grants permissions.
`;
  if (mode === "exam") return `${head}
Write 10 new exam-style questions on my weakest areas, one at a time. Each has a realistic scenario, a deciding phrase such as "most cost-effective" or "least operational overhead", and 4 options with exactly one defensible answer. Wait for my answer, then say why the right option fits and why each other option fails. Be strict, and tell me when you aren't certain of an AWS fact. At the end, list the ideas I should review.`;
  return `${head}
Tutor me the Socratic way:
- One question per message, and stop right after it. Make me predict, explain, find a flaw, or apply an idea to a new case.
- When I'm wrong, don't give the answer. Ask a narrower question that exposes the contradiction. Explain directly only after 2 or 3 failed tries, then test the same idea from another angle.
- Be strict: a vague or half-right answer isn't right. No flattery.
- Raise a level only after two independent checks, one of them recall without a hint. Re-test older topics without warning, and lower the level if I fail.
- My commands: "show progress", "harder", "easier", "just tell me", "save state".
- Tell me when you aren't certain of an AWS fact.
Start with my weakest area among the lessons I finished${done.length ? "" : " (none yet, so start with storage)"}.`;
}

export function questionPrompt(question, picked, lang) {
  const names = "ABCDEF";
  const options = question.options.map((o, i) => `${names[i]}. ${o[1][0]}`).join("\n");
  const letters = (list) => list.map((i) => names[i]).join(", ") || "nothing";
  return `This is an AWS SAA-C03 practice question.

${question.q[0]}
${options}

I chose: ${letters(picked)}. The answer key says: ${letters(question.options.flatMap((o, i) => (o[0] ? [i] : [])))}.

Don't lecture me. Ask me one question at a time until I can explain myself why the right answer fits and mine doesn't. If you think the answer key is wrong, say so and why. ${lang ? "Answer in Simplified Chinese and keep AWS service names in English." : ""}`.trim();
}

export const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function inline(text) {
  // Code is set aside first: nothing inside it is markup, but bold text may contain it.
  const codes = [];
  return escape(text)
    .replace(/`([^`]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^\w*])\*([^\s*][^*]*)\*(?![\w*])/g, "$1<em>$2</em>")
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

/** The small part of Markdown that the lessons use. Everything is escaped first. */
export function markdown(text) {
  const lines = text.split("\n");
  const out = [];
  const starts = /^(#{2,4} |[-*] |\d+\. |\||> |```)/;
  let i = 0;
  const take = (test, clean) => {
    const found = [];
    while (i < lines.length && test.test(lines[i])) found.push(lines[i++].replace(clean, ""));
    return found;
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) i += 1;
    else if (line.startsWith("```")) {
      i += 1;
      const code = [];
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i += 1;
      out.push(`<pre tabindex="0">${escape(code.join("\n"))}</pre>`);
    } else if (/^#{2,4} /.test(line)) {
      out.push(`<h3>${inline(line.replace(/^#+ /, ""))}</h3>`);
      i += 1;
    } else if (/^[-*] /.test(line)) out.push(`<ul>${take(/^[-*] /, /^[-*] /).map((x) => `<li>${inline(x)}</li>`).join("")}</ul>`);
    else if (/^\d+\. /.test(line)) out.push(`<ol>${take(/^\d+\. /, /^\d+\. /).map((x) => `<li>${inline(x)}</li>`).join("")}</ol>`);
    else if (line.startsWith("> ")) out.push(`<blockquote>${take(/^> ?/, /^> ?/).map(inline).join("<br>")}</blockquote>`);
    else if (line.startsWith("|")) {
      const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
      const rows = take(/^\|/, /^$/);
      const body = rows.slice(/^\|[\s:|-]+\|?$/.test(rows[1] ?? "") ? 2 : 1);
      out.push(`<div class="table" tabindex="0"><table><thead><tr>${cells(rows[0]).map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else {
      const words = [];
      while (i < lines.length && lines[i].trim() && (!words.length || !starts.test(lines[i]))) words.push(lines[i++]);
      out.push(`<p>${inline(words.join(" "))}</p>`);
    }
  }
  return out.join("");
}

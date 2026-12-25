import {
  AREAS, DOMAINS, SAFE_SCORE, TARGET, areaLevel, areaStats, buildCourse, dayOf, daysBetween, dueItems, finishExam,
  finishLesson, grade, inline, isOpen, isRight, markdown, newState, nextLessons, overall, pickPractice, questionPrompt, readBackup, readiness,
  shuffle, startExam, todayPlan, tutorPrompt,
} from "./logic.js";

const KEY = "saa-study";
const main = document.getElementById("main");
let state = load();
let course;
let quiz = null; // the running round of cards and questions; lives only until the page is closed
let lesson = null; // { id, open }
let peek = null; // id of the question shown in the other language
let saveFailed = false;

const today = () => dayOf();
const t = (en, zh) => (state.lang ? zh : en);
const say = (pair) => inline(pair[state.lang]);
const areaOf = (id) => AREAS.find((area) => area.id === id);
const minutes = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function load() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return readBackup(saved);
  } catch { /* unreadable: start fresh */ }
  return newState(dayOf());
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    saveFailed = false;
  } catch {
    if (!saveFailed) toast(t("This browser refuses to save your progress. Open the app in a normal window.", "浏览器拒绝保存进度，请在普通窗口中打开。"));
    saveFailed = true;
  }
}

let toastTimer;
function toast(text) {
  const box = document.getElementById("toast");
  box.textContent = text;
  box.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.remove("on"), 3500);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    if (!done) return toast(t("Copying didn't work here.", "此处无法复制。"));
  }
  toast(t("Copied", "已复制"));
}

const go = (hash) => { if (location.hash === `#${hash}`) render(); else location.hash = hash; };
const levels = (n) => `<span class="levels" role="img" aria-label="${t(`Level ${n} of 5`, `等级 ${n}/5`)}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? "on" : ""} ${i === TARGET ? "goal" : ""}"></i>`).join("")}</span>`;
const bar = (percent) => `<div class="bar"><i data-width="${percent}"></i></div>`;

/* ---------- Today ---------- */

function isInstalled() {
  return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function todayView() {
  const plan = todayPlan(state, course, today());
  const isPhone = matchMedia("(pointer: coarse)").matches;
  const answered = state.days[today()]?.a ?? 0;
  const ready = readiness(state, course);
  const steps = [];
  if (state.exam) steps.push(["exam/run", "▶", t("Continue your mock exam", "继续模拟考试"), t(`${minutes(state.exam.left)} left`, `剩余 ${minutes(state.exam.left)}`)]);
  if (plan.due.length) steps.push(["review", "↻", t(`Review ${plural(plan.due.length, "item")}`, `复习 ${plan.due.length} 项`), t("From memory, before anything new", "先凭记忆复习，再学新内容")]);
  for (const id of plan.lessons) steps.push([`lesson/${id}`, "＋", `${t("Lesson: ", "新课：")}${say(course.lessons.get(id).title)}`, areaOf(course.lessons.get(id).area).name[state.lang]]);
  if (plan.exam) steps.push([`exam/${plan.exam}`, "★", t(`Mock exam ${plan.exam}`, `模拟考试 ${plan.exam}`), t("65 questions, 130 minutes, can be paused", "65 题，130 分钟，可暂停")]);
  if (Object.keys(state.lessons).some((id) => state.lessons[id].done)) steps.push(["mixed", "?", t("10 mixed questions", "10 道混合题"), t("Weak spots first", "薄弱点优先")]);
  const [first, ...rest] = steps;

  const finish = plan.lessonsLeft
    ? t(`${plural(plan.lessonsLeft, "lesson")} left: about ${plural(plan.daysLeft, "day")} at ${state.perDay} a day, then the mock exams.`, `还剩 ${plan.lessonsLeft} 课：每天 ${state.perDay} 课约需 ${plan.daysLeft} 天，之后是模拟考试。`)
    : t("All lessons finished. Now mock exams and weak spots.", "课程已全部学完，接下来做模拟考试、补薄弱点。");
  return `
    <p class="soft small">${t(`Day ${plan.dayNumber}`, `第 ${plan.dayNumber} 天`)}${answered ? ` · ${t(`${plural(answered, "answer")} today`, `今天已答 ${answered} 次`)}` : ""}</p>
    <h1>${ready.ready ? t("You're ready to book the exam", "可以预约考试了") : t("What to do today", "今天的学习")}</h1>
    ${isPhone && !isInstalled() && !window.SAA_CONTENT ? `<div class="card note small"><b>${t("Add this app to your home screen first", "请先把它添加到主屏幕")}</b><p>${t("On iPhone: Share, then Add to Home Screen. On Android: menu, then Install or Add to Home screen. Then study only in that app: on iPhone it keeps its own progress, separate from Safari.", "iPhone：分享 → 添加到主屏幕。Android：菜单 → 安装应用或添加到主屏幕。之后只在该应用里学习：在 iPhone 上，它的进度与 Safari 分开保存。")}</p></div>` : ""}
    ${first ? `<a class="btn main wide" href="#${first[0]}">${first[2]}</a><p class="soft small">${first[3]}</p>` : `<div class="card"><p>${t("Done for today. Rest, or learn ahead.", "今天的任务已完成。休息一下，或提前学习。")}</p></div>`}
    ${rest.length ? `<h2>${t("Then", "然后")}</h2><ul class="plain card">${rest.map((s) => `<li><a class="item" href="#${s[0]}"><span class="dot" aria-hidden="true">${s[1]}</span><span><b>${s[2]}</b><br><span class="soft small">${s[3]}</span></span></a></li>`).join("")}</ul>` : ""}
    <p class="soft small">${finish}</p>
    ${plan.lessonsLeft ? `<label class="field small">${t("New lessons per day", "每天新课数")}<select data-change="perDay">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option ${n === state.perDay ? "selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}
    <p class="small soft" id="offline"></p>`;
}

/* ---------- Lessons ---------- */

function learnView() {
  const next = nextLessons(state, course)[0];
  return `<h1>${t("All lessons", "全部课程")}</h1>
    <p class="soft">${t("The order on the Today page is the recommended one. Here you can open any lesson.", "“今天”页面的顺序是推荐顺序，这里可以打开任意一课。")}</p>
    ${AREAS.map((area) => {
      const list = [...course.lessons.values()].filter((l) => l.area === area.id);
      const done = list.filter((l) => state.lessons[l.id]?.done).length;
      return `<h2>${say(area.name)} <span class="soft small">${done}/${list.length}</span></h2><ul class="plain card">${list.map((l) => {
        const isDone = state.lessons[l.id]?.done;
        return `<li><a class="item" href="#lesson/${l.id}"><span class="dot ${isDone ? "done" : ""}" aria-hidden="true">${isDone ? "✓" : l.id.split("-")[1]}</span><span>${say(l.title)}${isDone ? `<span class="soft small"> · ${t("done", "已完成")}</span>` : ""}</span>${l.id === next ? `<span class="tag">${t("Next", "下一课")}</span>` : ""}</a></li>`;
      }).join("")}</ul>`;
    }).join("")}`;
}

/** Two or three questions close a lesson; the others wait for the mixed rounds. */
function lessonCheck(id) {
  const own = [...course.questions.values()].filter((q) => q.lesson === id && !q.exam);
  const fresh = own.filter((q) => !state.items[q.id]);
  return (fresh.length >= 2 ? fresh : own).slice(0, 3).map((q) => ({ kind: "question", id: q.id }));
}

function lessonView(id) {
  const l = course.lessons.get(id);
  if (!l) return missing();
  if (lesson?.id !== id) lesson = { id, open: Boolean(state.lessons[id]?.done) };
  const saved = state.lessons[id] ?? {};
  return `<p class="soft small">${say(areaOf(l.area).name)}</p><h1>${say(l.title)}</h1>
    <div class="card"><span class="tag">${t("Think first", "先想一想")}</span><p class="stem">${say(l.ask)}</p>
      ${lesson.open ? `${saved.guess ? `<p class="soft small">${t("You wrote:", "你写的：")} ${inline(saved.guess)}</p>` : ""}<p><b>${t("Answer.", "答案。")}</b> ${say(l.answer)}</p>`
        : `<label class="field small">${t("Your answer, in a few words", "用几句话写下你的答案")}<textarea data-guess="${id}" lang="${state.lang ? "zh" : "en"}"></textarea></label>
      <button class="btn main wide" data-act="reveal">${t("Show the answer and the lesson", "显示答案和课文")}</button>
      <p class="small soft">${t("Already know this topic? Take the check now.", "已经掌握？可以直接做测验。")} <button class="btn slim" data-act="check">${t("Go to the check", "直接测验")}</button></p>`}
    </div>
    ${lesson.open ? `<div class="body">${markdown(l.body[state.lang])}</div>
    <h2>${t("In an exam question", "考题线索")}</h2><div class="table" tabindex="0"><table><thead><tr><th>${t("You read", "看到")}</th><th>${t("Think of", "想到")}</th></tr></thead><tbody>${l.cues.map((c) => `<tr><td>${say(c[0])}</td><td><b>${say(c[1])}</b></td></tr>`).join("")}</tbody></table></div>
    <h2>${t("Traps", "易错点")}</h2><ul>${l.traps.map((x) => `<li>${say(x)}</li>`).join("")}</ul>
    <button class="btn main wide" data-act="check">${saved.done ? t("Take the check again", "再做一次测验") : t("Check yourself to finish the lesson", "做测验并完成本课")}</button>` : ""}`;
}

/* ---------- Rounds of cards and questions ---------- */

function startQuiz(title, items, options = {}) {
  if (!items.length) {
    toast(t("Nothing to ask here right now.", "目前没有可答的题。"));
    return go("today");
  }
  quiz = { title, items, i: 0, picked: [], shown: false, right: 0, asked: 0, missed: [], ...options };
  orderOptions();
  go("quiz");
}

function orderOptions() {
  const item = quiz.items[quiz.i];
  if (item?.kind === "question") quiz.order = shuffle(course.questions.get(item.id).options.map((_, i) => i));
  quiz.picked = [];
  quiz.shown = false;
  peek = null;
}

const langOf = (id) => (peek === id ? 1 - state.lang : state.lang);
const swap = (id) => `<button class="btn slim" data-act="peek" data-id="${id}">${langOf(id) ? "English" : "中文"}</button>`;

function optionList(q, order, picked, shown, lang) {
  const many = q.options.filter((o) => o[0]).length > 1;
  return order.map((i) => {
    const [right, text, why] = q.options[i];
    const chosen = picked.includes(i);
    if (!shown) return `<button class="option ${many ? "many" : ""}" data-act="pick" data-i="${i}" aria-pressed="${chosen}"><span class="mark" aria-hidden="true">${chosen ? "✓" : ""}</span><span>${inline(text[lang])}</span></button>`;
    const label = right ? t("Right answer", "正确答案") : chosen ? t("Your choice, wrong", "你的选择，错误") : "";
    return `<div class="option ${right ? "right" : chosen ? "wrong" : ""}"><span class="mark" aria-hidden="true">${right ? "✓" : chosen ? "✕" : ""}</span><span>${label ? `<b class="small ${right ? "good" : "bad"}">${label}${right && chosen ? t(", your choice", "，你的选择") : ""}</b><br>` : ""}<b>${inline(text[lang])}</b><span class="why">${inline(why[lang])}</span></span></div>`;
  }).join("");
}

function quizView() {
  if (!quiz) return missing();
  if (quiz.i >= quiz.items.length) return quizEnd();
  const item = quiz.items[quiz.i];
  const lang = langOf(item.id);
  const head = `<div class="row between"><span class="soft small">${quiz.title} · ${quiz.i + 1}/${quiz.items.length}</span><span class="row">${swap(item.id)}<button class="btn slim" data-act="stop">${t("Stop", "结束")}</button></span></div>${bar((quiz.i / quiz.items.length) * 100)}`;
  if (item.kind === "card") {
    const c = course.cards.get(item.id);
    return `${head}<div class="card"><span class="tag">${t("From memory", "凭记忆回答")}</span><p class="stem" id="focus" tabindex="-1">${inline(c.q[lang])}</p>
      ${quiz.shown ? `<hr><p class="stem">${inline(c.a[lang])}</p>` : ""}</div>
      ${quiz.shown ? `<p>${t("How did it go? A vague answer counts as missed.", "答得如何？含糊的答案算没答出。")}</p><div class="choice"><button class="btn" data-act="card" data-grade="0">${t("Missed", "没答出")}</button><button class="btn" data-act="card" data-grade="1">${t("Partly", "部分")}</button><button class="btn" data-act="card" data-grade="2">${t("Got it", "答对了")}</button></div>`
        : `<p class="soft small">${t("Say the answer aloud or in your head first.", "先说出或默想答案。")}</p><button class="btn main wide" data-act="flip">${t("Show the answer", "显示答案")}</button>`}`;
  }
  const q = course.questions.get(item.id);
  const need = q.options.filter((o) => o[0]).length;
  const full = quiz.picked.length === need;
  const verdict = quiz.shown ? (isRight(q, quiz.picked)
    ? `<p class="verdict good" id="focus" tabindex="-1">${quiz.sure ? t("Right", "正确") : t("Right, but you weren't sure. It comes back tomorrow.", "正确，但你不确定，明天会再问。")}</p>`
    : `<p class="verdict bad" id="focus" tabindex="-1">${quiz.sure ? t("Wrong, and you were sure. Read why carefully.", "错误，而你很确定。请仔细看原因。") : t("Wrong. It comes back.", "错误，稍后会再问。")}</p>`) : "";
  return `${head}<p class="soft small">${say(course.lessons.get(q.lesson).title)}</p>
    <p class="stem" ${quiz.shown ? "" : `id="focus" tabindex="-1"`}>${inline(q.q[lang])}</p>${verdict}
    ${optionList(q, quiz.order, quiz.picked, quiz.shown, lang)}
    ${quiz.shown ? `<button class="btn main wide" data-act="next">${t("Next", "下一题")}</button>
      <div class="choice"><a class="btn slim" href="#lesson/${q.lesson}">${t("Open the lesson", "打开课文")}</a><button class="btn slim" data-act="ask" data-id="${q.id}">${t("Copy for an AI chat", "复制给 AI 讨论")}</button></div>`
      : `<div class="choice"><button class="btn" data-act="answer" data-sure="0" ${full ? "" : "disabled"}>${t("Answer, not sure", "提交，不确定")}</button><button class="btn main" data-act="answer" data-sure="1" ${full ? "" : "disabled"}>${t("Answer, I'm sure", "提交，确定")}</button></div>`}`;
}

function quizEnd() {
  const { right, asked, missed } = quiz;
  return `<h1>${t("Round finished", "本轮完成")}</h1><div class="card"><p class="big">${right}/${asked}</p><p class="soft">${t("right at the first try", "首次答对")}</p></div>
    ${quiz.lesson ? `<p>${t("Lesson finished. Its cards come up for review tomorrow.", "本课完成，相关卡片明天进入复习。")}</p>` : ""}
    ${missed.length ? `<h2>${t("Look at these again", "请再看一遍")}</h2><ul class="plain card">${[...new Set(missed)].map((id) => `<li><a class="item" href="#lesson/${id}"><span class="dot" aria-hidden="true">!</span><span>${say(course.lessons.get(id).title)}</span></a></li>`).join("")}</ul>` : ""}
    <a class="btn main wide" href="#today">${t("Back to today", "返回今天")}</a>`;
}

function record(item, result) {
  const lessonId = (item.kind === "card" ? course.cards : course.questions).get(item.id).lesson;
  grade(state, item.id, result, today());
  if (!item.again) {
    quiz.asked += 1;
    if (result) quiz.right += 1;
    else {
      quiz.missed.push(lessonId);
      quiz.items.push({ ...item, again: true }); // once more at the end of the round
    }
  }
  save();
}

function nextInQuiz() {
  quiz.i += 1;
  if (quiz.i < quiz.items.length) orderOptions();
  else if (quiz.lesson) {
    finishLesson(state, quiz.lesson, today());
    save();
  }
  render();
}

/* ---------- Practice ---------- */

const choice = { area: "", count: 10, only: "" };

function practiceView() {
  const pool = (options) => pickPractice(state, course, { today: today(), count: 999, ...options }).length;
  const total = pool(choice);
  const locked = [...course.questions.values()].filter((q) => !isOpen(state, q)).length;
  const select = (name, list) => `<select data-choice="${name}">${list.map(([value, label]) => `<option value="${value}" ${String(choice[name]) === String(value) ? "selected" : ""}>${label}</option>`).join("")}</select>`;
  return `<h1>${t("Practice", "练习")}</h1>
    <div class="card">
      <label class="field">${t("Area", "领域")}${select("area", [["", t("All lessons I finished", "所有已学课程")], ...AREAS.map((a) => [a.id, a.name[state.lang]])])}</label>
      <label class="field">${t("Questions", "题目")}${select("only", [["", t("Weak spots first", "薄弱点优先")], ["new", t("Only new ones, all lessons", "只做新题，含未学课程")], ["wrong", t("Only wrong or unsure ones", "只做错题和不确定的题")]])}</label>
      <label class="field">${t("How many", "数量")}${select("count", [[5, 5], [10, 10], [20, 20], [40, 40]])}</label>
      <button class="btn main wide" data-act="practice" ${total ? "" : "disabled"}>${total ? t(`Start (${total} available)`, `开始（可用 ${total} 题）`) : t("No questions match yet", "暂无符合条件的题")}</button>
    </div>
    ${locked ? `<p class="soft small">${t(`${locked} more questions are kept for the mock exams. They join the practice after each exam.`, `另有 ${locked} 题留给模拟考试，考完后加入练习。`)}</p>` : ""}
    <h2>${t("Study with any AI chat", "用任意 AI 继续辅导")}</h2>
    <div class="card"><p>${t("Copy a prompt with your levels and recent mistakes, and paste it into any AI chat you can reach. It then continues the one-question-at-a-time tutoring. This needs a connection; everything else here works offline.", "复制包含你的等级和近期错误的提示词，粘贴到任意可用的 AI 聊天中，即可继续一问一答的辅导。此功能需要联网，其余功能均可离线使用。")}</p>
      <div class="choice"><button class="btn" data-act="tutor" data-mode="tutor">${t("Copy tutor prompt", "复制辅导提示词")}</button><button class="btn" data-act="tutor" data-mode="exam">${t("Copy new-questions prompt", "复制出题提示词")}</button></div></div>`;
}

/* ---------- Mock exams ---------- */

function examsView() {
  const left = nextLessons(state, course).length;
  return `<h1>${t("Mock exams", "模拟考试")}</h1>
    <p>${t(`Like the real one: 65 questions, 130 minutes, no feedback until the end. Aim for ${SAFE_SCORE}% or more in two of them. AWS passes you at 720 of 1000, but doesn't publish how points are scaled, so leave a margin.`, `与真实考试相同：65 题，130 分钟，结束前不显示对错。目标是至少两次达到 ${SAFE_SCORE}%。AWS 的及格线是 720/1000，但没有公布换算方式，所以要留余量。`)}</p>
    ${left ? `<div class="card note small"><p>${t(`${plural(left, "lesson")} still open. A mock exam tells you most after the lessons, and each can be taken fresh only once.`, `还有 ${left} 课未学。学完再考最有参考价值，每套题只有第一次是全新的。`)}</p></div>` : ""}
    ${[1, 2, 3].map((no) => {
      const results = state.exams.map((e, index) => ({ ...e, index })).filter((e) => e.no === no);
      const running = state.exam?.no === no;
      return `<div class="card"><div class="row between"><h3>${t(`Mock exam ${no}`, `模拟考试 ${no}`)}</h3><a class="btn slim ${running || !results.length ? "main" : ""}" href="#exam/${running ? "run" : no}">${running ? t("Continue", "继续") : results.length ? t("Take again", "再考一次") : t("Open", "打开")}</a></div>
      ${results.map((e) => `<a class="item" href="#result/${e.index}"><span class="dot ${e.percent >= SAFE_SCORE ? "done" : ""}" aria-hidden="true">${e.percent >= SAFE_SCORE ? "✓" : "·"}</span><span>${e.percent}% · ${e.score}/${e.total}${e.repeat ? ` · ${t("repeat", "重考")}` : ""}<br><span class="soft small">${e.date} · ${t("review", "查看解析")}</span></span></a>`).join("")}</div>`;
    }).join("")}`;
}

function examIntro(no) {
  if (![1, 2, 3].includes(no)) return missing();
  if (state.exam) return `<h1>${t("An exam is already running", "已有考试进行中")}</h1><p>${t(`Finish mock exam ${state.exam.no} first.`, `请先完成模拟考试 ${state.exam.no}。`)}</p><a class="btn main wide" href="#exam/run">${t("Continue it", "继续考试")}</a>`;
  return `<h1>${t(`Mock exam ${no}`, `模拟考试 ${no}`)}</h1><ul><li>${t("65 questions in 130 minutes, 2 minutes each", "65 题，130 分钟，每题 2 分钟")}</li><li>${t("The clock stops when you leave the app. For a real test, do it in one sitting.", "离开应用时计时暂停。想模拟真实考试，请一次做完。")}</li><li>${t("Answer everything: a guess costs nothing. Flag what you want to see again.", "每题都要答，猜错不扣分。可标记想再看的题。")}</li></ul>
    <button class="btn main wide" data-act="begin" data-no="${no}">${t("Start the clock", "开始计时")}</button>`;
}

function examView() {
  const exam = state.exam;
  if (!exam) return missing();
  if (exam.list) {
    const open = exam.order.filter(([id]) => !exam.answers[id]?.length).length;
    return `<div class="row between"><h1>${t("Overview", "总览")}</h1><span id="timer">${minutes(exam.left)}</span></div>
      <p>${open ? t(`${plural(open, "question")} without an answer.`, `${open} 题未作答。`) : t("Every question has an answer.", "所有题目均已作答。")} ${t("An orange line marks flagged ones.", "橙色线表示已标记。")}</p>
      <div class="grid">${exam.order.map(([id], i) => `<button data-act="jump" data-i="${i}" class="${exam.answers[id]?.length ? "set" : ""} ${exam.flags[id] ? "flag" : ""} ${i === exam.i ? "here" : ""}" aria-label="${t("Question", "第")} ${i + 1}${exam.answers[id]?.length ? t(", answered", "，已答") : ""}${exam.flags[id] ? t(", flagged", "，已标记") : ""}">${i + 1}</button>`).join("")}</div>
      <div class="choice"><button class="btn" data-act="jump" data-i="${exam.i}">${t("Back to the questions", "返回题目")}</button><button class="btn main" data-act="submit">${exam.confirm ? t(`Really hand in${open ? ` with ${open} open` : ""}?`, `确定交卷${open ? `（${open} 题未答）` : ""}？`) : t("Hand in", "交卷")}</button></div>
      <button class="btn slim" data-act="leave">${t("Pause and leave", "暂停并离开")}</button>`;
  }
  const [id, order] = exam.order[exam.i];
  const q = course.questions.get(id);
  return `<div class="row between"><span class="soft small">${exam.i + 1}/${exam.order.length}</span><span id="timer">${minutes(exam.left)}</span><span class="row">${swap(id)}<button class="btn slim" data-act="flag" aria-pressed="${Boolean(exam.flags[id])}">${exam.flags[id] ? t("⚑ Flagged", "⚑ 已标记") : t("⚐ Flag", "⚐ 标记")}</button></span></div>
    <p class="stem" id="focus" tabindex="-1">${inline(q.q[langOf(id)])}</p>${optionList(q, order, exam.answers[id] ?? [], false, langOf(id))}
    <div class="choice"><button class="btn" data-act="step" data-by="-1" ${exam.i ? "" : "disabled"}>${t("Back", "上一题")}</button><button class="btn" data-act="overview">${t("Overview", "总览")}</button><button class="btn main" data-act="step" data-by="1">${t("Next", "下一题")}</button></div>`;
}

function resultView(index) {
  const e = state.exams[index];
  if (!e) return missing();
  const part = ([right, total], name) => `<li class="item"><span>${say(name)}</span><span>${bar((right / total) * 100)}</span><span>${right}/${total}</span></li>`;
  return `<h1>${t(`Mock exam ${e.no}`, `模拟考试 ${e.no}`)}${e.repeat ? t(" (repeat)", "（重考）") : ""}</h1>
    <div class="card"><p class="big">${e.percent}%</p><p>${t(`${e.score} of ${e.total} right in ${Math.round(e.used / 60)} minutes.`, `${e.total} 题答对 ${e.score} 题，用时 ${Math.round(e.used / 60)} 分钟。`)} ${e.percent >= SAFE_SCORE ? t("That's a safe margin.", "余量充足。") : e.percent >= 72 ? t("Around the pass mark, without a margin.", "在及格线附近，没有余量。") : t("Not there yet. The breakdown shows where to work.", "还没达到。请看下面的分项。")}</p></div>
    <h2>${t("Exam domains", "考试领域")}</h2><ul class="plain card">${Object.entries(e.domains).map(([id, v]) => part(v, DOMAINS[id])).join("")}</ul>
    <h2>${t("Your areas, weakest first", "各主题，由弱到强")}</h2><ul class="plain card">${Object.entries(e.areas).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([id, v]) => part(v, areaOf(id).name)).join("")}</ul>
    <h2>${t(`Wrong answers (${e.wrong.length})`, `错题（${e.wrong.length}）`)}</h2><p class="soft small">${t("They are in your review queue too.", "它们也已进入复习队列。")}</p>
    ${e.wrong.map((id) => {
      const q = course.questions.get(id);
      return q ? `<details class="card"><summary>${say(course.lessons.get(q.lesson).title)}</summary><p>${say(q.q)}</p>${optionList(q, q.options.map((_, i) => i), e.answers?.[id] ?? [], true, state.lang)}<a class="btn slim" href="#lesson/${q.lesson}">${t("Open the lesson", "打开课文")}</a></details>` : "";
    }).join("")}`;
}

/* ---------- Progress ---------- */

function progressView() {
  const r = readiness(state, course);
  const last = state.backup ? daysBetween(state.backup, today()) : null;
  return `<h1>${t("Progress", "进度")}</h1>
    <div class="card"><p class="big">${overall(state, course)}%</p>${bar(overall(state, course))}<p class="soft small">${t("Of level 4 in all ten areas. It starts from the levels of your tutoring on 24 December.", "以十个领域全部达到 4 级为 100%。起点是 12 月 24 日辅导时的等级。")}</p></div>
    <h2>${t("Ready for the real exam?", "可以参加正式考试了吗？")}</h2>
    <ul class="plain card">
      <li class="item"><span class="dot ${r.weak.length ? "" : "done"}" aria-hidden="true">${r.weak.length ? "·" : "✓"}</span><span>${t(`Level 4 in ${AREAS.length - r.weak.length} of ${AREAS.length} areas`, `${AREAS.length} 个领域中有 ${AREAS.length - r.weak.length} 个达到 4 级`)}</span></li>
      <li class="item"><span class="dot ${r.good >= 2 ? "done" : ""}" aria-hidden="true">${r.good >= 2 ? "✓" : "·"}</span><span>${t(`${SAFE_SCORE}% or more in ${r.good} of 2 fresh mock exams`, `首次模拟考试达到 ${SAFE_SCORE}%：${r.good}/2 次`)}</span></li>
    </ul>
    <h2>${t("Areas", "领域")}</h2><ul class="plain card">${AREAS.map((area) => {
      const s = areaStats(state, course, area);
      return `<li class="item"><span hidden></span><span><b>${say(area.name)}</b><br><span class="soft small">${t(`Lessons ${s.done}/${s.lessons}`, `课程 ${s.done}/${s.lessons}`)}${s.answered ? ` · ${t(`${Math.round(s.accuracy * 100)}% right`, `正确率 ${Math.round(s.accuracy * 100)}%`)}` : ""} · ${t(`recalled ${s.recalled}/${s.cards}`, `已记住 ${s.recalled}/${s.cards}`)}</span></span><span>${levels(areaLevel(state, course, area))}</span></li>`;
    }).join("")}</ul>
    <details class="card small"><summary>${t("How levels are earned", "等级如何获得")}</summary><p>${t("Level 3: 70% of the lessons and 65% right over at least 8 questions. Level 4: all lessons, 80% right over at least 14 questions, and 60% of the cards recalled on a later day. The percentage covers your latest 30 answers in the area. A second try on the same day doesn't count. Under 60% right, the level drops.", "3 级：完成 70% 的课程，且至少 8 题正确率达 65%。4 级：完成全部课程，至少 14 题正确率达 80%，且 60% 的卡片在之后的日子里能回忆出来。正确率按该领域最近 30 次作答计算，同一天的重试不计入。正确率低于 60% 时等级下降。")}</p></details>
    <h2>${t("Save your progress", "保存进度")}</h2>
    <div class="card"><p>${t("Progress lives only on this device. Save a copy every few days, and use it to move to another device or to show Claude your progress after the holiday.", "进度只保存在本设备上。请每隔几天保存一份，也可用它转移到其他设备，或在假期后给 Claude 看你的进度。")}</p>
      <p class="small ${last === null || last > 3 ? "warn" : "soft"}">${last === null ? t("No copy saved yet.", "尚未保存过。") : last === 0 ? t("Last copy: today.", "上次保存：今天。") : t(`Last copy: ${plural(last, "day")} ago.`, `上次保存：${last} 天前。`)}</p>
      <div class="choice"><button class="btn main" data-act="download">${t("Save a file", "保存为文件")}</button><button class="btn" data-act="copyState">${t("Copy as text", "复制为文本")}</button><label class="btn file">${t("Load a file", "读取文件")}<input type="file" accept=".json,application/json,text/plain" data-act="none"></label></div>
      <details><summary>${t("Load from text", "从文本读取")}</summary><textarea id="paste" aria-label="${t("Saved text", "保存的文本")}"></textarea><button class="btn slim" data-act="paste">${t("Load it", "读取")}</button></details></div>`;
}

let waiting = null; // a saved copy that would replace what is here

function confirmView() {
  if (!waiting) return missing();
  const line = (s) => t(`${plural(Object.values(s.lessons).filter((l) => l.done).length, "lesson")}, ${plural(Object.keys(s.items).length, "answered item")}, ${plural(s.exams.length, "mock exam")}`, `${Object.values(s.lessons).filter((l) => l.done).length} 课，${Object.keys(s.items).length} 项已答，${s.exams.length} 次模拟考试`);
  return `<h1>${t("Replace the progress on this device?", "替换本设备上的进度？")}</h1><div class="card"><p><b>${t("On this device:", "本设备：")}</b> ${line(state)}</p><p><b>${t("In the copy:", "备份：")}</b> ${line(waiting)}</p></div>
    <div class="choice"><a class="btn" href="#progress">${t("Keep mine", "保留本设备的")}</a><button class="btn main" data-act="replace">${t("Replace", "替换")}</button></div>`;
}

function offer(text) {
  try {
    waiting = readBackup(text);
    go("replace");
  } catch {
    toast(t("That isn't a saved copy of this app.", "这不是本应用的备份。"));
  }
}

/* ---------- Page ---------- */

const missing = () => `<h1>${t("Nothing is open here", "这里没有内容")}</h1><a class="btn main wide" href="#today">${t("Go to today", "前往今天")}</a>`;

/** Addresses that start something and then lead on. */
const starters = {
  review: () => startQuiz(t("Review", "复习"), dueItems(state, course, today()).slice(0, 40)),
  mixed: () => startQuiz(t("Mixed", "混合"), pickPractice(state, course, { today: today(), count: 10 }).map((q) => ({ kind: "question", id: q.id }))),
};

let shownAt = "";

function render() {
  if (!course) return;
  const hash = location.hash.slice(1) || "today";
  const [page, detail] = hash.split("/");
  if (starters[page]) {
    history.replaceState(null, "", "#today"); // so that Back doesn't start another round
    return starters[page]();
  }
  document.documentElement.lang = state.lang ? "zh-CN" : "en";
  const running = page === "exam" && detail === "run" && state.exam;
  document.body.classList.toggle("busy", Boolean(running || (page === "quiz" && quiz)));
  document.getElementById("top").innerHTML = `<b>SAA Study</b><button class="btn slim" data-act="lang">${state.lang ? "English" : "中文"}</button>`;
  const tab = { quiz: "practice", lesson: "learn", exam: "exams", result: "exams", replace: "progress" }[page] ?? page;
  document.getElementById("tabs").innerHTML = [["today", "Today", "今天"], ["learn", "Lessons", "课程"], ["practice", "Practice", "练习"], ["exams", "Exams", "模拟考"], ["progress", "Progress", "进度"]]
    .map(([id, en, zh]) => `<a href="#${id}" ${id === tab ? `aria-current="page"` : ""}>${t(en, zh)}</a>`).join("");
  const views = {
    today: todayView, learn: learnView, practice: practiceView, exams: examsView, progress: progressView, quiz: quizView, replace: confirmView,
    lesson: () => lessonView(detail), exam: () => (detail === "run" ? examView() : examIntro(Number(detail))), result: () => resultView(Number(detail)),
  };
  main.innerHTML = (views[page] ?? missing)();
  main.querySelectorAll("[data-width]").forEach((el) => { el.style.width = `${el.dataset.width}%`; });
  const guess = main.querySelector("[data-guess]");
  if (guess) guess.value = state.lessons[guess.dataset.guess]?.guess ?? "";
  const place = `${hash}/${page === "quiz" ? `${quiz?.i}/${quiz?.shown}` : running ? `${state.exam.i}/${Boolean(state.exam.list)}` : page === "lesson" ? lesson?.open : ""}`;
  if (place !== shownAt) {
    const isAnswer = page === "quiz" && quiz?.shown;
    const target = main.querySelector("#focus") ?? main;
    target.focus({ preventScroll: true });
    if (isAnswer) target.scrollIntoView({ block: "center" });
    else if (!(page === "lesson" && lesson?.open && shownAt === `${hash}/false`)) scrollTo(0, 0);
    shownAt = place;
  }
  showOffline();
}

const actions = {
  lang() { state.lang = 1 - state.lang; peek = null; save(); },
  peek({ id }) { peek = peek === id ? null : id; },
  reveal() { lesson.open = true; },
  check() {
    const { id } = lesson;
    startQuiz(t("Lesson check", "课后测验"), lessonCheck(id), { lesson: id });
    return false;
  },
  pick({ i }) {
    const index = Number(i);
    const exam = location.hash === "#exam/run" ? state.exam : null;
    const id = exam ? exam.order[exam.i][0] : quiz.items[quiz.i].id;
    const need = course.questions.get(id).options.filter((o) => o[0]).length;
    const picked = exam ? exam.answers[id] ?? [] : quiz.picked;
    let now;
    if (picked.includes(index)) now = picked.filter((x) => x !== index);
    else if (need === 1) now = [index];
    else if (picked.length < need) now = [...picked, index];
    else { toast(t(`Choose ${need}. Clear one first.`, `只能选 ${need} 项，请先取消一项。`)); return false; }
    if (exam) { exam.answers[id] = now; save(); } else quiz.picked = now;
  },
  answer({ sure }) {
    const item = quiz.items[quiz.i];
    quiz.sure = sure === "1";
    quiz.shown = true;
    record(item, isRight(course.questions.get(item.id), quiz.picked) ? (quiz.sure ? 2 : 1) : 0);
  },
  flip() { quiz.shown = true; },
  card({ grade: result }) { record(quiz.items[quiz.i], Number(result)); nextInQuiz(); return false; },
  next() { nextInQuiz(); return false; },
  stop() { quiz = null; go("today"); return false; },
  ask({ id }) { copy(questionPrompt(course.questions.get(id), quiz.picked, state.lang)); return false; },
  practice() {
    const list = pickPractice(state, course, { ...choice, count: Number(choice.count), today: today() });
    startQuiz(t("Practice", "练习"), list.map((q) => ({ kind: "question", id: q.id })));
    return false;
  },
  tutor({ mode }) { copy(tutorPrompt(state, course, mode, today())); return false; },
  begin({ no }) { state.exam = startExam(course, Number(no), state); save(); history.replaceState(null, "", "#exams"); go("exam/run"); return false; },
  step({ by }) {
    const exam = state.exam;
    if (exam.i + Number(by) >= exam.order.length) exam.list = true;
    else exam.i = Math.max(0, exam.i + Number(by));
    peek = null;
    save();
  },
  flag() { const id = state.exam.order[state.exam.i][0]; state.exam.flags[id] = !state.exam.flags[id]; save(); },
  overview() { state.exam.list = true; state.exam.confirm = false; save(); },
  jump({ i }) { state.exam.i = Number(i); state.exam.list = false; state.exam.confirm = false; save(); },
  leave() { save(); go("exams"); return false; },
  submit() {
    if (!state.exam.confirm) { state.exam.confirm = true; return true; }
    endExam();
    return false;
  },
  download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([backupText()], { type: "application/json" }));
    link.download = `saa-progress-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  },
  copyState() { copy(backupText()); },
  paste() { offer(document.getElementById("paste").value); return false; },
  replace() { state = waiting; waiting = null; quiz = null; save(); go("today"); return false; },
};

function backupText() {
  state.backup = today();
  save();
  return JSON.stringify(state);
}

function endExam() {
  finishExam(state, course, today());
  save();
  history.replaceState(null, "", "#exams");
  go(`result/${state.exams.length - 1}`);
}

document.addEventListener("click", (event) => {
  const el = event.target.closest("button[data-act]");
  if (!el || el.disabled) return;
  const spot = el.dataset.act === "pick" ? `[data-act="pick"][data-i="${el.dataset.i}"]` : `[data-act="${el.dataset.act}"]`;
  if (actions[el.dataset.act](el.dataset) === false) return;
  render();
  // The page was rebuilt: put the keyboard back where it was.
  if (document.activeElement === document.body) document.querySelector(spot)?.focus({ preventScroll: true });
});

document.addEventListener("change", (event) => {
  const el = event.target;
  if (el.dataset.change === "perDay") { state.perDay = Number(el.value); save(); render(); document.querySelector("[data-change]")?.focus(); }
  if (el.dataset.choice) { const name = el.dataset.choice; choice[name] = el.value; render(); document.querySelector(`[data-choice="${name}"]`)?.focus(); }
  if (el.type === "file" && el.files[0]) el.files[0].text().then(offer);
});

document.addEventListener("input", (event) => {
  const id = event.target.dataset.guess;
  if (id) { state.lessons[id] = { ...state.lessons[id], guess: event.target.value }; save(); }
});

document.addEventListener("keydown", (event) => {
  if (event.target.matches("textarea, select, input") || event.ctrlKey || event.metaKey || event.altKey) return;
  const options = main.querySelectorAll('[data-act="pick"]');
  if (/^[1-6]$/.test(event.key)) options[Number(event.key) - 1]?.click();
});

/** The exam clock runs only while the exam is on the screen. */
let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const passed = Math.min(5, (now - last) / 1000);
  last = now;
  const timer = document.getElementById("timer");
  if (!state.exam || !timer || document.hidden) return;
  state.exam.left = Math.max(0, state.exam.left - passed);
  timer.textContent = minutes(state.exam.left);
  timer.classList.toggle("bad", state.exam.left < 600);
  if (Math.round(state.exam.left) % 10 === 0) save();
  if (state.exam.left === 0) { toast(t("Time is up", "时间到")); endExam(); }
}, 1000);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); else if (location.hash.slice(1, 6) !== "exam/") render(); });
addEventListener("hashchange", render);

let offline = "";
function showOffline() {
  const el = document.getElementById("offline");
  if (el) el.textContent = { ready: t("✓ Saved on this device. Works without a connection.", "✓ 已保存到本设备，可离线使用。"), failed: t("Not saved for offline use yet. Open the app once with a good connection.", "尚未保存以供离线使用，请在网络良好时打开一次。"), file: t("This copy is one file and works without a connection.", "这是单文件版本，可离线使用。") }[offline] ?? "";
}

async function keepOffline() {
  if (window.SAA_CONTENT) offline = "file";
  else if (!("serviceWorker" in navigator)) offline = "failed";
  else {
    try {
      const registration = await navigator.serviceWorker.register("sw.js");
      const worker = registration.installing ?? registration.waiting;
      if (!registration.active && worker) {
        await new Promise((resolve, reject) => worker.addEventListener("statechange", () => {
          if (worker.state === "activated") resolve();
          if (worker.state === "redundant") reject(new Error("not installed"));
        }));
      }
      offline = "ready";
    } catch {
      offline = "failed";
    }
  }
  navigator.storage?.persist?.().catch(() => {});
  showOffline();
}

async function begin() {
  try {
    const files = window.SAA_CONTENT ?? Object.fromEntries(await Promise.all(AREAS.map(async ({ id }) => {
      const response = await fetch(`content/${id}.json`);
      if (!response.ok) throw new Error(id);
      return [id, await response.json()];
    })));
    course = buildCourse(files);
  } catch {
    main.innerHTML = `<h1>${t("The lessons didn't load", "课程未能加载")}</h1><p>${t("Check the connection and open the app again.", "请检查网络后重新打开。")}</p>`;
    return;
  }
  render();
  keepOffline();
}

begin();

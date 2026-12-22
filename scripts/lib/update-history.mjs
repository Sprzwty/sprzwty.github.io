/**
 * Update history: an article may carry a "Changelog" / "更新记录" / "更新履歴" heading followed by a
 * table (date, note, then any extra columns). It is lifted out of the body at sync time so the site
 * can show it in the article header. Sections without a dated table are left in the body untouched.
 */

const HEADING_RE = /^#{1,6}\s+[*_]*(?:changelog|update history|更新记录|更新历史|更新履歴)[*_]*\s*$/i;
const ANY_HEADING_RE = /^#{1,6}\s/;
const FENCE_RE = /^\s*(?:`{3,}|~{3,})/;
const DIVIDER_RE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
/** `2026-12-18`, `2026-12-18 → 21`, `2026-12-18 → 01-02` or `2026-12-18 → 2027-01-02`. */
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:\s*(?:→|->|–|—|~|〜|to|至)\s*(?:(?:(\d{4})-)?(\d{2})-)?(\d{2}))?$/;

function splitRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replace(/\\\|/g, "|"));
}

function parseDate(cell) {
  const match = DATE_RE.exec(cell.replace(/[*_`]/g, "").trim());
  if (!match) return null;
  const [, year, month, day, endYear, endMonth, endDay] = match;
  const date = `${year}-${month}-${day}`;
  if (!endDay) return { date };
  let endDate = `${endYear ?? year}-${endMonth ?? month}-${endDay}`;
  if (endDate < date && endMonth && !endYear) endDate = `${Number(year) + 1}-${endMonth}-${endDay}`;
  return endDate < date ? null : { date, endDate };
}

/** Returns the body without its update history, plus the entries in the order they were written. */
export function extractUpdates(markdown) {
  const lines = markdown.split(/\r?\n/);
  const none = { body: markdown, updates: [] };

  let inFence = false;
  let start = -1;
  for (let i = 0; i < lines.length && start < 0; i++) {
    if (FENCE_RE.test(lines[i])) inFence = !inFence;
    else if (!inFence && HEADING_RE.test(lines[i])) start = i;
  }
  if (start < 0) return none;

  let head = start + 1;
  while (head < lines.length && !lines[head].trim().startsWith("|")) {
    if (ANY_HEADING_RE.test(lines[head]) || FENCE_RE.test(lines[head])) return none;
    head++;
  }
  if (!DIVIDER_RE.test(lines[head + 1] ?? "")) return none;

  const headers = splitRow(lines[head]);
  const updates = [];
  let end = head + 2;
  for (; end < lines.length && lines[end].trim().startsWith("|"); end++) {
    const [dateCell, note = "", ...extra] = splitRow(lines[end]);
    const when = parseDate(dateCell);
    // A row we cannot date would vanish from the page, so keep the author's table as it is.
    if (!when) return none;
    const meta = extra
      .map((value, i) => (value ? `${headers[i + 2] ?? ""} ${value}`.trim() : ""))
      .filter(Boolean)
      .join(" · ");
    updates.push({ ...when, note, ...(meta ? { meta } : {}) });
  }
  if (updates.length === 0) return none;

  const body = [...lines.slice(0, start), ...lines.slice(end)].join("\n").replace(/\n{4,}/g, "\n\n\n").trim();
  return { body, updates };
}

/** Lifts the history out of every language of a body. `updatedAt` is the newest date in any of them. */
export function splitUpdates(sections) {
  const body = {};
  const updates = {};
  for (const [lang, markdown] of Object.entries(sections)) {
    const result = extractUpdates(markdown);
    body[lang] = result.body;
    if (result.updates.length > 0) {
      updates[lang] = result.updates.sort((a, b) => (b.endDate ?? b.date).localeCompare(a.endDate ?? a.date));
    }
  }
  const updatedAt = Object.values(updates).flat().map((entry) => entry.endDate ?? entry.date).sort().pop();
  return { body, updates, updatedAt };
}

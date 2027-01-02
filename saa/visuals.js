/** Draws the diagrams, decision trees and matching exercises in visuals/*.json. No page access, so Node can check them. */
import { escape, inline } from "./logic.js";

const CELL = { w: 124, h: 108 };
const BOX = { w: 104, h: 50 };
export const COLUMNS = 3;

const center = ([col, row]) => [col * CELL.w + CELL.w / 2, row * CELL.h + CELL.h / 2 + 8];
const isWide = (c) => /[\u2e80-\u9fff\uff00-\uffef]/.test(c);
/** Rough width in units of the font size; good enough to break lines. */
export const textWidth = (text) => [...text].reduce((sum, c) => sum + (isWide(c) ? 1 : /[A-Z0-9W]/.test(c) ? 0.66 : /[il.,:;'| ]/.test(c) ? 0.3 : 0.54), 0);

export function wrap(text, width) {
  const words = text.match(/[\u2e80-\u9fff\uff00-\uffef]|[^\s\u2e80-\u9fff\uff00-\uffef]+\s*|\s+/g) ?? [];
  const lines = [""];
  for (const word of words) {
    const now = lines.at(-1);
    if (now && textWidth((now + word).trim()) > width) lines.push(word.trimStart());
    else lines[lines.length - 1] = now + word;
  }
  return lines.map((line) => line.trim()).filter(Boolean);
}

/** Where a line between two boxes leaves the first and reaches the second. */
function ends(a, b) {
  const [ax, ay] = center(a);
  const [bx, by] = center(b);
  const [dx, dy] = [bx - ax, by - ay];
  const reach = (pad) => Math.min(dx ? (BOX.w / 2 + pad) / Math.abs(dx) : Infinity, dy ? (BOX.h / 2 + pad) / Math.abs(dy) : Infinity);
  const [from, to] = [reach(1), 1 - reach(5)];
  return [ax + dx * from, ay + dy * from, ax + dx * to, ay + dy * to].map((n) => Math.round(n * 10) / 10);
}

function crosses([x1, y1, x2, y2], at) {
  const [cx, cy] = center(at);
  for (let i = 0; i <= 60; i += 1) {
    const [x, y] = [x1 + ((x2 - x1) * i) / 60, y1 + ((y2 - y1) * i) / 60];
    if (Math.abs(x - cx) < BOX.w / 2 + 2 && Math.abs(y - cy) < BOX.h / 2 + 2) return true;
  }
  return false;
}

const holds = (outer, inner) => outer !== inner && outer.from[0] <= inner.from[0] && outer.from[1] <= inner.from[1] && outer.to[0] >= inner.to[0] && outer.to[1] >= inner.to[1];
const depthBelow = (group, groups) => groups.some((other) => holds(group, other)) ? 1 : 0;

function linkOf(visual, key) {
  const [a, b] = key.split(">");
  return visual.links.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** One picture of a flow: the whole design, with the parts of the current step lit up. */
export function flowSvg(visual, scenario, stepIndex, lang) {
  const nodes = new Map(visual.nodes.map((n) => [n.id, n]));
  const groups = visual.groups ?? [];
  const steps = visual.scenarios[scenario].steps;
  const step = steps[stepIndex];
  const off = new Set(visual.scenarios[scenario].off ?? []);
  const lit = new Set(step.on);
  const seen = new Set(steps.slice(0, stepIndex).flatMap((s) => s.on));
  const rows = Math.max(...visual.nodes.map((n) => n.at[1]), ...groups.map((g) => g.to[1])) + 1;
  const out = [];

  for (const group of [...groups].sort((a, b) => depthBelow(b, groups) - depthBelow(a, groups))) {
    const outer = depthBelow(group, groups);
    const [side, top, bottom] = outer ? [9, 35, 14] : [4, 20, 7];
    const x = group.from[0] * CELL.w + (CELL.w - BOX.w) / 2 - side;
    const y = center(group.from)[1] - BOX.h / 2 - top;
    const width = (group.to[0] - group.from[0]) * CELL.w + BOX.w + side * 2;
    const height = (group.to[1] - group.from[1]) * CELL.h + BOX.h + top + bottom;
    out.push(`<rect class="v-group ${outer ? "outer" : ""}" x="${x}" y="${y}" width="${width}" height="${height}" rx="9"/><text class="v-label" x="${x + 7}" y="${y + 13}">${escape(group.name[lang])}</text>`);
  }
  for (const [a, b, label] of visual.links) {
    const isOff = off.has(a) || off.has(b) || off.has(`${a}>${b}`);
    const forward = lit.has(`${a}>${b}`);
    const backward = lit.has(`${b}>${a}`);
    const [from, to] = backward ? [b, a] : [a, b];
    const [x1, y1, x2, y2] = ends(nodes.get(from).at, nodes.get(to).at);
    const active = forward || backward;
    const passed = seen.has(`${a}>${b}`) || seen.has(`${b}>${a}`);
    out.push(`<path class="v-link ${active ? (step.bad ? "bad" : "on") : passed ? "seen" : ""} ${isOff ? "off" : ""}" d="M${x1} ${y1}L${x2} ${y2}" marker-end="url(#${active ? (step.bad ? "tip-bad" : "tip-on") : "tip"})"/>`);
    if (label) {
      const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
      out.push(`<text class="v-note" x="${mx + (x1 === x2 ? 6 : 0)}" y="${my + (y1 === y2 ? -6 : 4)}" text-anchor="${x1 === x2 ? "start" : "middle"}">${escape(label[lang])}</text>`);
    }
    if (active) out.push(`<circle class="v-dot ${step.bad ? "bad" : ""}" r="5"><animateMotion dur="1.3s" repeatCount="indefinite" path="M${x1} ${y1}L${x2} ${y2}"/></circle>`);
  }
  for (const node of visual.nodes) {
    const [cx, cy] = center(node.at);
    const lines = wrap(node.name[lang], 7.4);
    const state = lit.has(node.id) ? (step.bad ? "bad" : "on") : seen.has(node.id) ? "seen" : "";
    out.push(`<g class="v-node ${state} ${off.has(node.id) ? "off" : ""}"><rect x="${cx - BOX.w / 2}" y="${cy - BOX.h / 2}" width="${BOX.w}" height="${BOX.h}" rx="9"/>${lines.map((line, i) => `<text x="${cx}" y="${cy + 4.5 + (i - (lines.length - 1) / 2) * 14.5}" text-anchor="middle">${escape(line)}</text>`).join("")}${off.has(node.id) ? `<text class="v-cross" x="${cx + BOX.w / 2 - 4}" y="${cy - BOX.h / 2 + 7}" text-anchor="middle">✕</text>` : ""}</g>`);
  }
  const tip = (id) => `<marker id="${id}" viewBox="0 0 8 8" refX="6" refY="4" markerUnits="userSpaceOnUse" markerWidth="${id === "tip" ? 9 : 13}" markerHeight="${id === "tip" ? 9 : 13}" orient="auto-start-reverse"><path d="M0 0L8 4L0 8z"/></marker>`;
  return `<svg class="flow" viewBox="0 0 ${COLUMNS * CELL.w} ${rows * CELL.h + 14}" role="img" aria-label="${escape(visual.title[lang])}"><defs>${tip("tip")}${tip("tip-on")}${tip("tip-bad")}</defs>${out.join("")}</svg>`;
}

/** Everything that would make a visual wrong or unreadable. */
export function visualProblems(visual) {
  const problems = [];
  const isText = (t) => Array.isArray(t) && t.length === 2 && t.every((s) => typeof s === "string" && s.trim()) && !/[\u4e00-\u9fff]/.test(t[0]);
  const text = (name, t, max = Infinity) => {
    if (!isText(t)) problems.push(`${name} needs [English, Chinese]`);
    else if (t.some((s) => textWidth(s) > max)) problems.push(`${name} is too long: ${t.join(" / ")}`);
  };
  text("title", visual.title, 34);
  if (visual.type === "flow") {
    const ids = new Set(visual.nodes.map((n) => n.id));
    const places = new Set();
    if (ids.size !== visual.nodes.length) problems.push("node ids repeat");
    for (const n of visual.nodes) {
      text(`node ${n.id}`, n.name);
      if (isText(n.name) && n.name.some((s) => wrap(s, 7.4).length > 3 || wrap(s, 7.4).some((l) => textWidth(l) > 7.9))) problems.push(`node ${n.id}: the name doesn't fit its box (3 lines of about 14 letters or 7 Chinese characters)`);
      const [c, r] = n.at ?? [];
      if (!(Number.isInteger(c) && c >= 0 && c < COLUMNS && Number.isInteger(r) && r >= 0 && r < 7)) problems.push(`node ${n.id}: at must be [0-2, 0-6]`);
      if (places.has(`${c},${r}`)) problems.push(`node ${n.id} shares its place`);
      places.add(`${c},${r}`);
    }
    for (const g of visual.groups ?? []) {
      const inside = visual.nodes.filter((n) => n.at[0] >= g.from[0] && n.at[0] <= g.to[0] && n.at[1] >= g.from[1] && n.at[1] <= g.to[1]);
      if (!inside.length) problems.push(`group ${g.name?.[0]} is empty`);
      text(`group ${g.name?.[0]}`, g.name, (g.to[0] - g.from[0]) * 11 + 9.6);
      const around = (visual.groups ?? []).filter((other) => holds(other, g));
      if (around.length > 1) problems.push(`group ${g.name?.[0]} is nested more than twice`);
      for (const other of visual.groups) {
        const apart = other.to[0] < g.from[0] || other.from[0] > g.to[0] || other.to[1] < g.from[1] || other.from[1] > g.to[1];
        if (other !== g && !apart && !holds(other, g) && !holds(g, other)) problems.push(`groups ${g.name?.[0]} and ${other.name?.[0]} overlap`);
      }
    }
    for (const [a, b, label] of visual.links) {
      if (!ids.has(a) || !ids.has(b)) { problems.push(`link ${a}>${b} has an unknown end`); continue; }
      const at = (id) => visual.nodes.find((n) => n.id === id).at;
      for (const n of visual.nodes) if (n.id !== a && n.id !== b && crosses(ends(at(a), at(b)), n.at)) problems.push(`link ${a}>${b} runs through ${n.id}: move a node`);
      if (label) text(`label of ${a}>${b}`, label, 8);
    }
    if (!visual.scenarios?.length) problems.push("needs scenarios");
    visual.scenarios?.forEach((s, i) => {
      text(`scenario ${i}`, s.name, 22);
      if (!(s.steps?.length >= 2 && s.steps.length <= 8)) problems.push(`scenario ${i} needs 2 to 8 steps`);
      for (const key of s.off ?? []) if (!ids.has(key) && !linkOf(visual, key)) problems.push(`scenario ${i}: unknown off ${key}`);
      s.steps?.forEach((step, j) => {
        text(`scenario ${i} step ${j}`, step.say, 170);
        if (!step.on?.length) problems.push(`scenario ${i} step ${j} lights nothing`);
        for (const key of step.on ?? []) if (key.includes(">") ? !linkOf(visual, key) : !ids.has(key)) problems.push(`scenario ${i} step ${j}: unknown ${key}`);
      });
    });
  } else if (visual.type === "decide") {
    const reached = new Set();
    const visit = (id, depth) => {
      const node = visual.nodes[id];
      if (!node) return problems.push(`unknown node ${id}`);
      if (depth > 6) return problems.push("the tree is too deep or has a loop");
      reached.add(id);
      if (node.result) { text(`${id}.result`, node.result); return text(`${id}.why`, node.why); }
      text(`${id}.ask`, node.ask);
      if (!(node.options?.length >= 2 && node.options.length <= 5)) return problems.push(`${id} needs 2 to 5 options`);
      return node.options.forEach(([label, next]) => { text(`${id} option`, label); visit(next, depth + 1); });
    };
    visit(visual.start, 0);
    for (const id of Object.keys(visual.nodes)) if (!reached.has(id)) problems.push(`${id} can't be reached`);
  } else if (visual.type === "match") {
    if (!(visual.pairs?.length >= 4 && visual.pairs.length <= 6)) problems.push("needs 4 to 6 pairs");
    visual.pairs?.forEach(([a, b], i) => { text(`pair ${i} left`, a, 60); text(`pair ${i} right`, b, 34); });
    for (const lang of [0, 1]) if (new Set(visual.pairs?.map((p) => p[1]?.[lang])).size !== visual.pairs?.length) problems.push("two pairs have the same right side");
  } else problems.push(`unknown type ${visual.type}`);
  return problems;
}

export const caption = (text) => inline(text);

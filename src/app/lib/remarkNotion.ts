import { visit } from 'unist-util-visit';

/**
 * Remark plugins that recover Notion block semantics which notion-to-md flattens into plain
 * Markdown / a handful of raw HTML tags:
 *  - callout  → `> 💡 text`            → <aside data-icon="💡">
 *  - toggle   → `<details><summary>…`  → <details><summary>
 *  - underline / line break → `<u>…</u>`, `<br>` → <u>, <br>
 * Raw HTML is otherwise dropped by react-markdown, so these are mapped explicitly.
 */

// Loose mdast shapes — avoids a direct dependency on @types/mdast.
interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
  data?: Record<string, unknown>;
}

const LEADING_EMOJI_RE = /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)\s*/u;
const DETAILS_OPEN_RE = /^<details(\s[^>]*)?>$/i;
const DETAILS_CLOSE_RE = /^<\/details>$/i;
const SUMMARY_RE = /^<summary[^>]*>([\s\S]*)<\/summary>$/i;
const U_OPEN_RE = /^<u>$/i;
const U_CLOSE_RE = /^<\/u>$/i;
const BR_RE = /^<br\s*\/?>$/i;

/**
 * notion-to-md emits `<details>\n<summary>…</summary>\nchildren\n</details>` with no blank lines,
 * which CommonMark treats as ONE html block (children are never parsed as Markdown). Put every tag
 * on its own block so children are parsed normally.
 */
const INDENTED_LINE = /^(?: {4}|\t)(.*)$/;

/**
 * Notion nests a toggle's children with a 4-space indent. CommonMark reads that as a code
 * block, and language auto-detect then labels the prose "Shell". If the indented run contains
 * a Markdown heading, it is article text — dedent it. Real code stays indented unless it has one.
 */
export function dedentIndentedMarkdown(source: string): string {
  const lines = source.split('\n');
  const out: string[] = [];
  let index = 0;
  while (index < lines.length) {
    if (!INDENTED_LINE.test(lines[index])) {
      out.push(lines[index]);
      index += 1;
      continue;
    }

    const start = index;
    let end = index;
    while (end < lines.length && (lines[end].trim() === '' || INDENTED_LINE.test(lines[end]))) {
      end += 1;
    }

    const body = lines.slice(start, end).map((line) => {
      const match = INDENTED_LINE.exec(line);
      return match ? match[1] : line;
    }).join('\n');

    if (/^#{1,6}\s+\S/m.test(body)) {
      out.push(body);
    } else {
      for (let line = start; line < end; line += 1) {
        out.push(lines[line]);
      }
    }
    index = end;
  }
  return out.join('\n');
}

export function normalizeNotionMarkdown(source: string): string {
  return dedentIndentedMarkdown(source)
    .replace(/(<details[^>\n]*>)[ \t]*\n/gi, '$1\n\n')
    .replace(/(<\/summary>)[ \t]*\n/gi, '$1\n\n')
    .replace(/\n[ \t]*(<\/details>)/gi, '\n\n$1');
}

function htmlValue(node: MdNode): string {
  return node.type === 'html' ? (node.value ?? '').trim() : '';
}

/** Wraps the siblings between a matching open/close html pair into a single node. */
function groupPairs(
  parent: MdNode,
  isOpen: (value: string) => boolean,
  isClose: (value: string) => boolean,
  build: (open: MdNode, inner: MdNode[]) => MdNode,
): void {
  const kids = parent.children;
  if (!kids) {
    return;
  }

  const result: MdNode[] = [];
  for (let i = 0; i < kids.length; i++) {
    const node = kids[i];
    let end = -1;
    if (isOpen(htmlValue(node))) {
      let depth = 1;
      for (let j = i + 1; j < kids.length && end < 0; j++) {
        const value = htmlValue(kids[j]);
        if (isOpen(value)) {
          depth++;
        } else if (isClose(value)) {
          depth--;
          if (depth === 0) {
            end = j;
          }
        }
      }
    }

    if (end > i) {
      result.push(build(node, kids.slice(i + 1, end)));
      i = end;
    } else {
      result.push(node);
    }
  }
  parent.children = result;
}

function buildDetails(_open: MdNode, inner: MdNode[]): MdNode {
  const summaryMatch = inner[0] ? SUMMARY_RE.exec(htmlValue(inner[0])) : null;
  const body = summaryMatch ? inner.slice(1) : inner;
  const children: MdNode[] = [];
  if (summaryMatch) {
    children.push({
      type: 'paragraph',
      data: { hName: 'summary' },
      children: [{ type: 'text', value: summaryMatch[1].replace(/<[^>]+>/g, '') }],
    });
  }
  children.push(...body);
  return { type: 'notionDetails', data: { hName: 'details' }, children };
}

function buildUnderline(_open: MdNode, inner: MdNode[]): MdNode {
  return { type: 'notionUnderline', data: { hName: 'u' }, children: inner };
}

export function remarkNotionHtml() {
  return (tree: MdNode) => {
    visit(tree as never, (node: MdNode) => {
      if (!node.children) {
        return;
      }
      groupPairs(node, (v) => DETAILS_OPEN_RE.test(v), (v) => DETAILS_CLOSE_RE.test(v), buildDetails);
      groupPairs(node, (v) => U_OPEN_RE.test(v), (v) => U_CLOSE_RE.test(v), buildUnderline);
      node.children = node.children.map((child) => (BR_RE.test(htmlValue(child)) ? { type: 'break' } : child));
    });
  };
}

/** `> 💡 text` (how notion-to-md exports a callout) → <aside data-icon="💡">; plain quotes are untouched. */
export function remarkNotionCallout() {
  return (tree: MdNode) => {
    visit(tree as never, 'blockquote', (node: MdNode) => {
      const first = node.children?.[0];
      if (!first || (first.type !== 'paragraph' && first.type !== 'heading')) {
        return;
      }
      const text = first.children?.[0];
      if (!text || text.type !== 'text' || !text.value) {
        return;
      }
      const match = LEADING_EMOJI_RE.exec(text.value);
      if (!match) {
        return;
      }

      text.value = text.value.slice(match[0].length);
      if (text.value === '') {
        first.children?.shift();
      }
      if (first.children?.length === 0) {
        node.children?.shift();
      }
      node.data = { hName: 'aside', hProperties: { dataIcon: match[1] } };
    });
  };
}

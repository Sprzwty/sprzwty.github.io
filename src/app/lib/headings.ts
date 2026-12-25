export interface TocHeading {
  id: string;
  /** 1 for the main sections of a text, 2 for the ones inside them. */
  depth: number;
  text: string;
}

/** Only the first three Markdown levels get an id and a place in the table of contents. */
const LAST_LINKED_LEVEL = 3;

/** Deterministic, URL-safe heading id (supports Latin + CJK). */
export function slugifyHeading(text: string): string {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || 'section';
}

function createIdMaker() {
  const counts = new Map<string, number>();
  return (text: string) => {
    const base = slugifyHeading(text);
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };
}

/** How deep each heading sits, whatever level the author started with or skipped: ## #### ## → 1 2 1. */
export function headingDepths(levels: number[]): number[] {
  const open: number[] = [];
  return levels.map((level) => {
    while (open.length > 0 && open[open.length - 1] >= level) open.pop();
    return open.push(level);
  });
}

/**
 * Extract the headings for the table of contents from Markdown source (ignoring fenced code blocks),
 * with the ids that `remarkHeadings` gives them on the page.
 */
export function extractHeadings(markdown: string): TocHeading[] {
  const found: { level: number; text: string }[] = [];
  let inCodeBlock = false;

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^(`{3,}|~{3,})/.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    const match = /^(#+)\s+(.+?)(?:\s+#+)?$/.exec(line);
    if (!match || match[1].length > LAST_LINKED_LEVEL) continue;

    const text = match[2]
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/[*_`~]/g, '')
      .trim();
    if (text) found.push({ level: match[1].length, text });
  }

  const nextId = createIdMaker();
  const depths = headingDepths(found.map(({ level }) => level));
  return found.map(({ text }, index) => ({ id: nextId(text), depth: depths[index], text }));
}

interface MdNode {
  type: string;
  depth?: number;
  value?: string;
  children?: MdNode[];
  data?: { hProperties?: Record<string, unknown> };
}

const textOf = (node: MdNode): string => node.value ?? node.children?.map(textOf).join('') ?? '';

const LOOK_BY_DEPTH = [
  'text-2xl mt-10 mb-4',
  'text-xl mt-8 mb-3',
  'text-lg mt-6 mb-2',
  'text-base mt-5 mb-2',
];

/**
 * remark plugin: gives headings the levels that fit the page around the text, without gaps. `first` is the
 * level of its main sections: 2 in an article, whose headings also get ids to link to, lower down elsewhere.
 */
export function remarkHeadings({ first }: { first: number }) {
  return (tree: MdNode) => {
    const headings: (MdNode & { depth: number })[] = [];
    const collect = (node: MdNode) => {
      if (node.type === 'heading') headings.push(node as MdNode & { depth: number });
      node.children?.forEach(collect);
    };
    collect(tree);

    const isArticle = first === 2;
    const nextId = createIdMaker();
    headingDepths(headings.map(({ depth }) => depth)).forEach((depth, index) => {
      const heading = headings[index];
      const id = isArticle && heading.depth <= LAST_LINKED_LEVEL ? nextId(textOf(heading)) : undefined;
      const look = LOOK_BY_DEPTH[Math.min(isArticle ? depth - 1 : depth, LOOK_BY_DEPTH.length - 1)];
      heading.data = { ...heading.data, hProperties: { id, className: `${look} first:mt-0 font-semibold leading-[1.35] text-foreground` } };
      heading.depth = Math.min(first + depth - 1, 6);
    });
  };
}

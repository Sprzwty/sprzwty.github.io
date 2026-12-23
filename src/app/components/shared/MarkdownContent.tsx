import { createContext, memo, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { common } from 'lowlight';
import { Check, Circle, CircleCheck, Copy, ExternalLink } from 'lucide-react';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { cn } from '../ui/utils';
import { useI18n, localeSerifFontFamily, localeReadingLetterSpacing, localeTranslations, ensureCjkFont, type Locale } from '../../context/i18n';
import { hasFormula } from '../../lib/hasFormula';
import { contentLocale, LOCALE_HTML_LANG } from '../../lib/localized';
import { normalizeNotionMarkdown, remarkNotionCallout, remarkNotionHtml } from '../../lib/remarkNotion';
import { remarkHeadings } from '../../lib/headings';
import '../../../styles/code-highlight.css';

/** Monospace stays on the system stack even inside serif reading copy. */
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const CODE_STYLE = { fontFamily: MONO_STACK, letterSpacing: 'normal' };

/** Commands are called "Shell" in Notion. The library takes that for a recorded session and leaves them without colours. */
const REHYPE_HIGHLIGHT_OPTIONS = { languages: { ...common, shell: common.bash } };

const LANG_LABELS: Record<string, string> = {
  bash: 'Shell',
  shell: 'Shell',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  python: 'Python',
  c: 'C',
  cpp: 'C++',
  plaintext: 'Plain Text',
  markdown: 'Markdown',
  json: 'JSON',
  yaml: 'YAML',
  html: 'HTML',
  css: 'CSS',
  sql: 'SQL',
  rust: 'Rust',
  go: 'Go',
  java: 'Java',
};

/** Callout accent colors, picked from the callout's icon (Notion's default 💡 stays neutral). */
const CALLOUT_TONES: Array<{ icons: string; color: string }> = [
  { icons: '⚠🚨❗‼', color: '#d97706' },
  { icons: '❌⛔🔥🚫', color: '#dc2626' },
  { icons: '✅✔🎉👍', color: '#16a34a' },
  { icons: 'ℹ📌📝💬🔖', color: '#2563eb' },
];
const CALLOUT_NEUTRAL_TONE = 'var(--muted-foreground)';

const IMAGE_FILENAME_RE = /^\S+\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i;

function calloutTone(icon: string): string {
  const match = CALLOUT_TONES.find((tone) => Array.from(tone.icons).some((char) => icon.includes(char)));
  return match?.color ?? CALLOUT_NEUTRAL_TONE;
}

/** notion-to-md falls back to the file name / "image" when a Notion image has no caption — hide those. */
function captionFromAlt(alt: string | undefined): string {
  const text = (alt ?? '').trim();
  if (text === '' || text === 'image' || IMAGE_FILENAME_RE.test(text)) {
    return '';
  }
  return text;
}

function formatLangLabel(lang: string): string {
  const key = lang.toLowerCase();
  return LANG_LABELS[key] ?? lang.charAt(0).toUpperCase() + lang.slice(1);
}

const MARKDOWN_PREVIEW_LANGS = new Set(['markdown', 'md', 'mdx']);

function extractLang(className?: string): string | null {
  if (!className) {
    return null;
  }
  const match = /language-([^\s]+)/.exec(className);
  return match?.[1]?.toLowerCase() ?? null;
}

/**
 * Render a code block as Markdown when Notion labeled it Markdown, or when it has no language
 * and the body is a heading plus prose. An explicit language such as Shell stays source code.
 */
function shouldPreviewMarkdown(lang: string | null, source: string): boolean {
  if (lang && MARKDOWN_PREVIEW_LANGS.has(lang)) {
    return true;
  }
  if (lang && lang !== 'plaintext') {
    return false;
  }
  return source.trim().length > 80 && /^#{1,6}\s+\S/m.test(source);
}

// Minimal hast shapes for inspecting a paragraph's children.
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { href?: string };
  children?: HastNode[];
}

/**
 * A paragraph holding only a bare URL (`[url](url)` — how Notion bookmarks / embeds / link previews
 * are exported, and what GFM auto-links produce). Returns the URL, otherwise null.
 */
function standaloneUrl(node: HastNode | undefined): string | null {
  const kids = (node?.children ?? []).filter((child) => !(child.type === 'text' && (child.value ?? '').trim() === ''));
  const link = kids.length === 1 ? kids[0] : undefined;
  if (link?.tagName !== 'a' || !link.properties?.href) {
    return null;
  }
  const label = (link.children ?? []).map((child) => child.value ?? '').join('');
  return label === link.properties.href && /^https?:\/\//i.test(label) ? label : null;
}

function BookmarkCard({ url }: { url: string }) {
  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    // Not a parseable URL — fall back to showing it verbatim.
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="not-prose mb-5 last:mb-0 flex items-center gap-3 rounded-lg border px-4 py-3 transition-colors hover:bg-[var(--muted)] no-underline"
      style={{ borderColor: 'var(--border)', color: 'var(--foreground)' }}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{host}</span>
        <span className="block truncate text-xs text-muted-foreground" style={CODE_STYLE}>
          {url}
        </span>
      </span>
      <ExternalLink className="size-4 shrink-0" style={{ color: 'var(--muted-foreground)' }} aria-hidden="true" />
    </a>
  );
}

/** The language of the text around a component, which may differ from the interface. */
const TextLocale = createContext<Locale>('en');

/** A to-do of a list that can only be read: a mark, not a checkbox that nobody can tick. */
function TaskMark({ done }: { done: boolean }) {
  const { tasks } = localeTranslations[useContext(TextLocale)];
  const Mark = done ? CircleCheck : Circle;
  return (
    <>
      <Mark className={cn('mr-2 inline size-4 align-[-0.125em]', done ? 'text-brand' : 'text-muted-foreground')} aria-hidden="true" />
      <span className="sr-only">{done ? tasks.done : tasks.open}: </span>
    </>
  );
}

function CodeBlock({ className, children }: { className?: string; children: ReactNode }) {
  const { t, locale } = useI18n();
  const lang = extractLang(className);
  const codeRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const text = codeRef.current?.textContent ?? '';
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <div className="code-block my-6 first:mt-0 last:mb-0 not-prose">
      <div className="code-block-header" lang={LOCALE_HTML_LANG[locale]}>
        <span>{lang ? formatLangLabel(lang) : t.code.label}</span>
        <button type="button" onClick={handleCopy} className="code-block-copy">
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          <span aria-live="polite">{copied ? t.excerpt.copied : t.excerpt.copy}</span>
        </button>
      </div>
      <pre className="code-block-pre">
        <code ref={codeRef} className={className} style={CODE_STYLE}>
          {children}
        </code>
      </pre>
    </div>
  );
}

function textFromChildren(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(textFromChildren).join('');
  if (children && typeof children === 'object' && 'props' in children) {
    return textFromChildren((children as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

const LINK_CLASS = 'text-brand underline decoration-brand/45 underline-offset-[3px]';

/** One fixed set, so that React keeps the elements of a text when something around it changes. */
const COMPONENTS: Components = {
  p: ({ node, children }) => {
    const bookmarkUrl = standaloneUrl(node as HastNode | undefined);
    if (bookmarkUrl) return <BookmarkCard url={bookmarkUrl} />;
    return <p className="mb-5 last:mb-0 text-foreground leading-[1.85]">{children}</p>;
  },
  a: ({ href, children }) => (href?.startsWith('#')
    ? <Link to={href} className={LINK_CLASS}>{children}</Link>
    : <a href={href} target="_blank" rel="noreferrer" className={LINK_CLASS}>{children}</a>),
  ul: ({ className, children }) => {
    const isTaskList = className?.includes('contains-task-list') ?? false;
    return (
      // Without bullets Safari no longer calls it a list, so the role says it.
      <ul
        role={isTaskList ? 'list' : undefined}
        className={`${isTaskList ? 'list-none pl-1' : 'list-disc pl-6'} mb-5 last:mb-0 flex flex-col gap-2 text-foreground leading-[1.8]`}
      >
        {children}
      </ul>
    );
  },
  ol: ({ start, children }) => (
    <ol start={start} className="list-decimal pl-6 mb-5 last:mb-0 flex flex-col gap-2 text-foreground leading-[1.8]">{children}</ol>
  ),
  input: ({ type, checked }) => (type === 'checkbox' ? <TaskMark done={checked ?? false} /> : null),
  blockquote: ({ children }) => (
    <blockquote className="pl-5 pr-4 py-2.5 mb-5 last:mb-0 rounded-r-lg border-l-[3px] border-brand bg-brand/6 text-muted-foreground leading-[1.85] [&:lang(en)]:italic">
      {children}
    </blockquote>
  ),
  // Notion callout (see remarkNotionCallout): tinted panel with the callout icon in the gutter.
  aside: (props) => {
    const icon = String((props as Record<string, unknown>)['data-icon'] ?? '');
    const tone = calloutTone(icon);
    return (
      <aside
        className="mb-5 last:mb-0 flex gap-3 rounded-lg px-4 py-3.5"
        style={{
          background: `color-mix(in srgb, ${tone} 10%, transparent)`,
          border: `1px solid color-mix(in srgb, ${tone} 28%, transparent)`,
        }}
      >
        <span className="shrink-0 select-none text-xl leading-[1.6]" aria-hidden="true">{icon}</span>
        <div className="min-w-0 flex-1">{props.children}</div>
      </aside>
    );
  },
  // Notion toggle (see remarkNotionHtml).
  details: ({ children }) => (
    <details className="mb-5 last:mb-0 rounded-lg border border-border px-4 py-2.5">{children}</details>
  ),
  summary: ({ children }) => (
    <summary className="cursor-pointer select-none font-medium text-foreground leading-[1.8]">{children}</summary>
  ),
  pre: ({ children }) => <>{children}</>,
  code: ({ node: _node, className, children, ...props }) => {
    if (!className?.includes('hljs')) return <code style={CODE_STYLE} {...props}>{children}</code>;
    const source = textFromChildren(children).replace(/\n$/, '');
    if (shouldPreviewMarkdown(extractLang(className), source)) return <MarkdownContent content={source} headingLevel={5} />;
    return <CodeBlock className={className}>{children}</CodeBlock>;
  },
  // Spans (not <figure>) because an image is nested inside a <p>, where block elements are invalid.
  img: ({ src, alt }) => {
    const caption = captionFromAlt(alt);
    return (
      <span className="block my-6">
        <span className="block rounded-lg overflow-hidden">
          <ImageWithFallback src={src ?? ''} alt={caption} className="w-full h-auto" />
        </span>
        {caption && <span className="block mt-2 text-center text-sm text-muted-foreground leading-relaxed">{caption}</span>}
      </span>
    );
  },
  hr: () => <hr className="my-8 border-border" />,
  table: ({ children }) => (
    <div className="overflow-x-auto mb-5 last:mb-0">
      <table className="w-full text-sm border-collapse text-foreground">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-border bg-muted px-3 py-2 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-border px-3 py-2">{children}</td>,
};

/** Undefined for texts without formulas. Until the code for them is here, formulas show as typed. */
function useFormulaPlugins(content: string) {
  const [plugins, setPlugins] = useState<typeof import('./formulaPlugins')>();
  const needed = useMemo(() => hasFormula(content), [content]);

  useEffect(() => {
    if (needed) import('./formulaPlugins').then(setPlugins, () => {});
  }, [needed]);

  return needed ? plugins : undefined;
}

interface MarkdownContentProps {
  /** Markdown source pulled from Notion (via notion-to-md). */
  content: string;
  className?: string;
  /** Level of the main headings inside the text: one below the heading above it. See `remarkHeadings`. */
  headingLevel?: number;
}

/**
 * Renders Notion-sourced Markdown (headings, lists, to-dos, quotes, callouts, toggles, code blocks,
 * images with captions, bookmarks, tables, math) as styled, book-like reading copy. Set in the Noto
 * Serif family (matched across Latin/SC/JP cuts so mixed-language diary entries stay visually
 * consistent) with type-aware vertical rhythm — headings get breathing room above and cling to the
 * paragraph that follows, rather than every block being spaced identically. Shared between diary
 * entries and blog article bodies.
 *
 * Memoized: rendering a long article takes a while, and most changes on a page don't touch its text.
 */
export const MarkdownContent = memo(function MarkdownContent({ content, className, headingLevel = 2 }: MarkdownContentProps) {
  const { locale } = useI18n();
  const written = contentLocale(content) ?? locale;
  const formulas = useFormulaPlugins(content);

  useEffect(() => {
    if (written !== 'en') ensureCjkFont(written);
  }, [written]);

  const text = useMemo(() => (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, ...(formulas ? [formulas.remarkMath] : []), remarkNotionHtml, remarkNotionCallout, [remarkHeadings, { first: headingLevel }]]}
      rehypePlugins={[...(formulas ? [formulas.rehypeKatex] : []), [rehypeHighlight, REHYPE_HIGHLIGHT_OPTIONS]]}
      components={COMPONENTS}
    >
      {normalizeNotionMarkdown(content)}
    </ReactMarkdown>
  ), [content, headingLevel, formulas]);

  return (
    <TextLocale.Provider value={written}>
      <div
        lang={LOCALE_HTML_LANG[written]}
        className={cn('markdown-content', className)}
        style={{
          fontFamily: localeSerifFontFamily[written],
          letterSpacing: localeReadingLetterSpacing[written],
        }}
      >
        {text}
      </div>
    </TextLocale.Provider>
  );
});

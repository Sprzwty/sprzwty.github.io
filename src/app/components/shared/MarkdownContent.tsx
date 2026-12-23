import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { ImageWithFallback } from '../figma/ImageWithFallback';
import { useI18n, localeSerifFontFamily, localeReadingLetterSpacing, ensureCjkFont } from '../../context/i18n';
import { contentLanguage } from '../../lib/localized';
import { normalizeNotionMarkdown, remarkNotionCallout, remarkNotionHtml } from '../../lib/remarkNotion';
import { slugifyHeading } from '../../lib/headings';
import 'katex/dist/katex.min.css';
import '../../../styles/code-highlight.css';

/** Monospace stays on the system stack even inside serif reading copy. */
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const REHYPE_HIGHLIGHT_OPTIONS = {
  aliases: {
    shell: 'bash',
    sh: 'bash',
    zsh: 'bash',
    plain: 'plaintext',
    text: 'plaintext',
    'plain-text': 'plaintext',
    js: 'javascript',
    ts: 'typescript',
    py: 'python',
    yml: 'yaml',
    md: 'markdown',
    'c++': 'cpp',
    h: 'c',
  },
} as const;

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
        <span className="block truncate text-xs" style={{ color: 'var(--muted-foreground)', fontFamily: MONO_STACK, letterSpacing: 'normal' }}>
          {url}
        </span>
      </span>
      <ExternalLink className="size-4 shrink-0" style={{ color: 'var(--muted-foreground)' }} aria-hidden="true" />
    </a>
  );
}

interface MarkdownContentProps {
  /** Markdown source pulled from Notion (via notion-to-md). */
  content: string;
  className?: string;
}

function CodeBlock({ className, children }: { className?: string; children: ReactNode }) {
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
      <div className="code-block-header">
        <span>{lang ? formatLangLabel(lang) : 'Code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="code-block-copy"
          aria-label="Copy code"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="code-block-pre">
        <code ref={codeRef} className={className} style={{ fontFamily: MONO_STACK, letterSpacing: 'normal' }}>
          {children}
        </code>
      </pre>
    </div>
  );
}

/**
 * Renders Notion-sourced Markdown (headings, lists, to-dos, quotes, callouts, toggles, code blocks,
 * images with captions, bookmarks, tables, math) as styled, book-like reading copy. Set in the Noto
 * Serif family (matched across Latin/SC/JP cuts so mixed-language diary entries stay visually
 * consistent) with type-aware vertical rhythm — headings get breathing room above and cling to the
 * paragraph that follows, rather than every block being spaced identically. Shared between diary
 * entries and blog article bodies.
 */
function textFromChildren(children: ReactNode): string {
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(textFromChildren).join('');
  if (children && typeof children === 'object' && 'props' in children) {
    return textFromChildren((children as { props?: { children?: ReactNode } }).props?.children);
  }
  return '';
}

/** Memoized: rendering a long article takes a while, and most changes on a page don't touch its text. */
export const MarkdownContent = memo(function MarkdownContent({ content, className }: MarkdownContentProps) {
  const { locale } = useI18n();
  const lang = contentLanguage(content);
  const cjk = lang === 'zh-CN' || lang === 'ja';
  const headingCounts = new Map<string, number>();

  useEffect(() => {
    if (lang === 'zh-CN') ensureCjkFont('zh');
    if (lang === 'ja') ensureCjkFont('ja');
  }, [lang]);

  const nextHeadingId = (children: ReactNode): string => {
    const base = slugifyHeading(textFromChildren(children));
    const seen = headingCounts.get(base) ?? 0;
    headingCounts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen}`;
  };

  return (
    <div
      lang={lang}
      className={`markdown-content ${className ?? ''}`}
      style={{
        fontFamily: lang === 'zh-CN' ? localeSerifFontFamily.zh : lang === 'ja' ? localeSerifFontFamily.ja : localeSerifFontFamily[locale],
        letterSpacing: cjk ? '0.05em' : localeReadingLetterSpacing[locale],
      }}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath, remarkNotionHtml, remarkNotionCallout]}
        rehypePlugins={[[rehypeKatex], [rehypeHighlight, REHYPE_HIGHLIGHT_OPTIONS]]}
        components={{
          h1: ({ children }) => (
            <h2 id={nextHeadingId(children)} style={{ color: 'var(--foreground)', fontWeight: 600, lineHeight: 1.3 }} className="text-2xl mt-10 mb-4 first:mt-0">{children}</h2>
          ),
          h2: ({ children }) => (
            <h3 id={nextHeadingId(children)} style={{ color: 'var(--foreground)', fontWeight: 600, lineHeight: 1.35 }} className="text-xl mt-8 mb-3 first:mt-0">{children}</h3>
          ),
          h3: ({ children }) => (
            <h4 id={nextHeadingId(children)} style={{ color: 'var(--foreground)', fontWeight: 600, lineHeight: 1.4 }} className="text-lg mt-6 mb-2 first:mt-0">{children}</h4>
          ),
          p: ({ node, children }) => {
            const bookmarkUrl = standaloneUrl(node as HastNode | undefined);
            if (bookmarkUrl) {
              return <BookmarkCard url={bookmarkUrl} />;
            }
            return <p className="mb-5 last:mb-0" style={{ color: 'var(--foreground)', lineHeight: '1.85' }}>{children}</p>;
          },
          a: ({ href, children }) => {
            const style = {
              color: 'var(--brand)',
              textDecoration: 'underline',
              textDecorationColor: 'color-mix(in srgb, var(--brand) 45%, transparent)',
              textUnderlineOffset: '3px',
            };
            if (href?.startsWith('#')) return <Link to={href} style={style}>{children}</Link>;
            return <a href={href} target="_blank" rel="noreferrer" style={style}>{children}</a>;
          },
          ul: ({ className: listClassName, children }) => {
            const isTaskList = listClassName?.includes('contains-task-list') ?? false;
            return (
              <ul
                className={`${isTaskList ? 'list-none pl-1' : 'list-disc pl-6'} mb-5 last:mb-0 flex flex-col gap-2`}
                style={{ color: 'var(--foreground)', lineHeight: '1.8' }}
              >
                {children}
              </ul>
            );
          },
          ol: ({ children }) => (
            <ol className="list-decimal pl-6 mb-5 last:mb-0 flex flex-col gap-2" style={{ color: 'var(--foreground)', lineHeight: '1.8' }}>{children}</ol>
          ),
          input: ({ type, checked }) =>
            type === 'checkbox' ? (
              <input type="checkbox" checked={checked ?? false} disabled readOnly className="mr-2 size-4 align-middle accent-[var(--brand)]" />
            ) : null,
          blockquote: ({ children }) => (
            <blockquote
              className={`pl-5 pr-4 py-2.5 mb-5 last:mb-0 rounded-r-lg ${cjk ? 'not-italic' : 'italic'}`}
              style={{
                borderLeft: '3px solid var(--brand)',
                backgroundColor: 'color-mix(in srgb, var(--brand) 6%, transparent)',
                color: 'var(--muted-foreground)',
                lineHeight: '1.85',
              }}
            >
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
            <details className="mb-5 last:mb-0 rounded-lg border px-4 py-2.5" style={{ borderColor: 'var(--border)' }}>
              {children}
            </details>
          ),
          summary: ({ children }) => (
            <summary className="cursor-pointer select-none" style={{ color: 'var(--foreground)', fontWeight: 500, lineHeight: '1.8' }}>
              {children}
            </summary>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className: codeClassName, children, ...props }) => {
            const isBlock = codeClassName?.includes('hljs') ?? false;
            const source = textFromChildren(children).replace(/\n$/, '');
            if (isBlock && shouldPreviewMarkdown(extractLang(codeClassName), source)) {
              return <MarkdownContent content={source} />;
            }
            if (isBlock) {
              return <CodeBlock className={codeClassName}>{children}</CodeBlock>;
            }
            return (
              <code
                style={{ fontFamily: MONO_STACK, letterSpacing: 'normal' }}
                {...props}
              >
                {children}
              </code>
            );
          },
          // Spans (not <figure>) because an image is nested inside a <p>, where block elements are invalid.
          img: ({ src, alt }) => {
            const caption = captionFromAlt(alt);
            return (
              <span className="block my-6">
                <span className="block rounded-lg overflow-hidden">
                  <ImageWithFallback src={src ?? ''} alt={caption} className="w-full h-auto" />
                </span>
                {caption && (
                  <span className="block mt-2 text-center text-sm" style={{ color: 'var(--muted-foreground)', lineHeight: 1.6 }}>
                    {caption}
                  </span>
                )}
              </span>
            );
          },
          hr: () => <hr className="my-8" style={{ borderColor: 'var(--border)' }} />,
          table: ({ children }) => (
            <div className="overflow-x-auto mb-5 last:mb-0">
              <table className="w-full text-sm border-collapse" style={{ color: 'var(--foreground)' }}>{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border px-3 py-2 text-left" style={{ borderColor: 'var(--border)', background: 'var(--muted)', fontWeight: 600 }}>{children}</th>
          ),
          td: ({ children }) => (
            <td className="border px-3 py-2" style={{ borderColor: 'var(--border)' }}>{children}</td>
          ),
        }}
      >
        {normalizeNotionMarkdown(content)}
      </ReactMarkdown>
    </div>
  );
});

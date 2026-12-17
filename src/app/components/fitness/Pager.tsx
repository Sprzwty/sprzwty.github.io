import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { Button } from '../ui/button';

/** Neighbours shown on each side of the current page before collapsing into "…". */
const SIBLINGS = 1;

function pageItems(page: number, count: number): (number | 'gap')[] {
  const items: (number | 'gap')[] = [];
  for (let p = 1; p <= count; p++) {
    if (p === 1 || p === count || Math.abs(p - page) <= SIBLINGS) items.push(p);
    else if (items[items.length - 1] !== 'gap') items.push('gap');
  }
  return items;
}

interface PagerProps {
  page: number;
  pageCount: number;
  onChange: (p: number) => void;
  pageSize?: number;
  pageSizeOptions?: readonly number[];
  onPageSizeChange?: (size: number) => void;
  totalItems?: number;
}

export function Pager({
  page,
  pageCount,
  onChange,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
  totalItems,
}: PagerProps) {
  const { t, locale } = useI18n();
  const minOption = pageSizeOptions ? Math.min(...pageSizeOptions) : Infinity;
  const showSizePicker = Boolean(onPageSizeChange && pageSize && pageSizeOptions && (totalItems === undefined || totalItems > minOption));

  if (pageCount <= 1 && !showSizePicker) return null;

  const perPageLabel = (n: number) => (locale === 'zh' ? `${n} 条/页` : locale === 'ja' ? `${n}件/頁` : `${n} / page`);

  return (
    <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
      {showSizePicker ? (
        <div className="flex items-center gap-1 rounded-lg p-0.5 border" style={{ borderColor: 'var(--border)' }}>
          {pageSizeOptions!.map((n) => {
            const active = n === pageSize;
            return (
              <button
                key={n}
                type="button"
                onClick={() => onPageSizeChange!(n)}
                className="rounded-md px-2 py-1 text-xs tabular-nums transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--brand-soft)' : 'transparent',
                  color: active ? 'var(--brand)' : 'var(--muted-foreground)',
                  fontWeight: active ? 'var(--font-weight-medium)' : 'var(--font-weight-normal)',
                }}
                aria-pressed={active}
                title={perPageLabel(n)}
              >
                {n}
              </button>
            );
          })}
        </div>
      ) : (
        <div />
      )}

      {pageCount > 1 && (
        <nav className="flex items-center justify-center gap-1 flex-wrap">
          <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label={t.fitness.pager.prev}>
            <ChevronLeft className="size-4" />
          </Button>
          {pageItems(page, pageCount).map((item, i) =>
            item === 'gap' ? (
              <span key={`gap-${i}`} className="px-1 text-sm" style={{ color: 'var(--muted-foreground)' }}>…</span>
            ) : (
              <Button
                key={item}
                variant={item === page ? 'secondary' : 'ghost'}
                size="sm"
                className="min-w-8 tabular-nums"
                onClick={() => onChange(item)}
              >
                {item}
              </Button>
            ),
          )}
          <Button variant="ghost" size="sm" disabled={page >= pageCount} onClick={() => onChange(page + 1)} aria-label={t.fitness.pager.next}>
            <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}

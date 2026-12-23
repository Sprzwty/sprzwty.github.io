import { useState } from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { LIMITS, type Category } from '../../lib/deadlines/model';
import { Button } from '../ui/button';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '../ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { OVERDUE_COLOR, categoryColor } from './theme';

interface CategoryPickerProps {
  id: string;
  labelId: string;
  value: string | null;
  categories: Category[];
  onChange: (category: string | null) => void;
}

/** Picks an existing category or names a new one. Notion creates the new one when the item is saved. */
export function CategoryPicker({ id, labelId, value, categories, onChange }: CategoryPickerProps) {
  const { t } = useI18n();
  const d = t.deadlines;
  const f = d.form;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const name = search.trim();
  const same = (other: string) => other.toLowerCase() === name.toLowerCase();
  const known = categories.map((c) => c.name);
  // A category that was just named is not in Notion yet.
  const names = value !== null && !known.includes(value) ? [...known, value] : known;
  const matches = names.filter((n) => n.toLowerCase().includes(name.toLowerCase()));
  const rows: (string | null)[] = name === '' ? [...matches, null] : matches;
  // Enter picks the first row, so that is the current category or, while searching, the exact match.
  const isFirst = (row: string | null) => (name === '' ? row === value : row !== null && same(row));
  rows.sort((a, b) => Number(isFirst(b)) - Number(isFirst(a)));
  const hasComma = name.includes(',');
  const canCreate = name !== '' && !hasComma && !names.some(same);

  const toggle = (next: boolean) => {
    setOpen(next);
    setSearch('');
  };
  const choose = (category: string | null) => {
    onChange(category);
    toggle(false);
  };
  const swatch = (category: string | null) => <span className="size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(category, categories) }} />;

  return (
    // Modal, so that the list scrolls inside the dialog.
    <Popover open={open} onOpenChange={toggle} modal>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={open} aria-labelledby={`${labelId} ${id}`} className="justify-between font-normal">
          {value === null
            ? <span style={{ color: 'var(--muted-foreground)' }}>{f.categoryChoose}</span>
            : <span className="flex min-w-0 items-center gap-2">{swatch(value)}<span className="truncate">{value}</span></span>}
          <ChevronsUpDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
        <Command shouldFilter={false} label={f.category}>
          <CommandInput value={search} onValueChange={setSearch} placeholder={f.categorySearch} maxLength={LIMITS.category} />
          <CommandList label={f.category}>
            <CommandGroup>
              {rows.map((row) => (
                <CommandItem key={row ?? ''} value={row === null ? 'none' : `name:${row}`} onSelect={() => choose(row)}>
                  {swatch(row)}<span className="truncate">{row ?? d.uncategorized}</span>
                  {row === value && <Check className="ml-auto" />}
                </CommandItem>
              ))}
              {canCreate && <CommandItem value="create" onSelect={() => choose(name)}><Plus /><span className="truncate">{f.categoryCreate(name)}</span></CommandItem>}
            </CommandGroup>
          </CommandList>
          {name === '' && <p className="flex items-center gap-2 border-t px-3 py-2 text-xs" style={{ color: 'var(--muted-foreground)' }}><Plus className="size-3.5" />{f.categoryNew}</p>}
          {hasComma && <p role="alert" className="border-t px-3 py-2 text-xs" style={{ color: OVERDUE_COLOR }}>{f.noComma}</p>}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

import { useState, type FormEvent } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { LIMITS, STATUSES, type Category, type Deadline, type DeadlineInput, type Period, type Status } from '../../lib/deadlines/model';
import { MINUTE, addDays, dueMs, isDateOnly, startOfDay, toIso, toLocalDay, toLocalInput, toMs } from '../../lib/deadlines/time';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../ui/alert-dialog';
import { Button } from '../ui/button';
import { Checkbox } from '../ui/checkbox';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { CategoryPicker } from './CategoryPicker';
import { OVERDUE_COLOR } from './theme';

const DEFAULT_DUE_HOUR = 18;

/** New items are due tomorrow evening until the user picks a time. */
function defaultPeriod(): Period {
  return { rangeStart: null, due: toIso(toLocalInput(new Date(addDays(startOfDay(Date.now()), 1)).setHours(DEFAULT_DUE_HOUR))) };
}

/** What the two date fields show. The start is only a day, unless it already has a time. */
function dateFields({ rangeStart, due }: Period) {
  const start = rangeStart === null ? null : toMs(rangeStart);
  const end = dueMs({ due });
  const startHasTime = start !== null && start !== startOfDay(start);
  return {
    startHasTime,
    start: start === null ? '' : startHasTime ? toLocalInput(start) : toLocalDay(start),
    due: end === null ? '' : toLocalInput(isDateOnly(due!) ? end - MINUTE : end),
  };
}

interface DeadlineDialogProps {
  /** Null creates a new deadline. */
  item: Deadline | null;
  /** Dates and category to start a new deadline with. */
  period?: Period;
  defaultCategory: string | null;
  categories: Category[];
  onClose: () => void;
  /** Resolves to false when saving failed and the form should stay open. */
  onSave: (changes: DeadlineInput) => Promise<boolean>;
  onDelete: () => void;
}

export function DeadlineDialog({ item, period, defaultCategory, categories, onClose, onSave, onDelete }: DeadlineDialogProps) {
  const { t } = useI18n();
  const f = t.deadlines.form;
  /** Gets the focus back on close; read before the title field takes it. */
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const [title, setTitle] = useState(item?.title ?? '');
  const [dates] = useState<Period>(() => item ?? period ?? defaultPeriod());
  const [initial] = useState(() => dateFields(dates));
  const [start, setStart] = useState(initial.start);
  const [due, setDue] = useState(initial.due);
  const [category, setCategory] = useState(item ? item.category : defaultCategory);
  const [status, setStatus] = useState<Status>(item?.status ?? 'todo');
  const [pinned, setPinned] = useState(item?.pinned ?? false);
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [saving, setSaving] = useState(false);
  // Dates that were not touched are saved as they are.
  const datesChanged = start !== initial.start || due !== initial.due;
  const startAfterDue = datesChanged && start !== '' && due !== '' && new Date(initial.startHasTime ? start : `${start}T00:00`) >= new Date(due);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (startAfterDue) return;
    setSaving(true);
    // Untouched fields keep their original value: a date without a time stays one, and formatted Notion text is not rewritten.
    const rangeStart = start === initial.start ? dates.rangeStart : start && initial.startHasTime ? toIso(start) : start || null;
    const saved = await onSave({
      title: title === item?.title ? title : title.trim(),
      // Notion cannot store a start without a due date.
      rangeStart: due ? rangeStart : null,
      due: due === initial.due ? dates.due : due ? toIso(due) : null,
      category,
      status,
      pinned,
      notes: notes === item?.notes ? notes : notes.trim(),
    });
    setSaving(false);
    if (saved) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto" aria-describedby={undefined} onCloseAutoFocus={() => opener?.focus({ preventScroll: true })}>
        <DialogHeader>
          <DialogTitle>{item ? f.edit : f.create}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="deadline-title">{f.title}</Label>
            <Input id="deadline-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} pattern=".*\S.*" required autoFocus />
          </div>
          <div className="grid gap-x-3 gap-y-2 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="deadline-start">{initial.startHasTime ? f.startTime : f.start}</Label>
              <Input
                id="deadline-start"
                type={initial.startHasTime ? 'datetime-local' : 'date'}
                value={start}
                onChange={(e) => setStart(e.target.value)}
                max={initial.startHasTime ? '9999-12-31T23:59' : '9999-12-31'}
                disabled={!due}
                aria-invalid={startAfterDue}
                aria-describedby="deadline-start-note"
                className="dark:[color-scheme:dark]"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="deadline-due">{f.due}</Label>
              <Input id="deadline-due" type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} max="9999-12-31T23:59" className="dark:[color-scheme:dark]" />
            </div>
            {startAfterDue && <p id="deadline-start-note" role="alert" className="text-sm sm:col-span-2" style={{ color: OVERDUE_COLOR }}>{f.startAfterDue}</p>}
            {!start && <p id="deadline-start-note" className="text-xs sm:col-span-2" style={{ color: 'var(--muted-foreground)' }}>{f.startHint}</p>}
          </div>
          <div className="flex flex-col gap-2">
            <Label id="deadline-category-label" htmlFor="deadline-category">{f.category}</Label>
            <CategoryPicker id="deadline-category" labelId="deadline-category-label" value={category} categories={categories} onChange={setCategory} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ToggleGroup type="single" variant="outline" size="sm" aria-label={f.status} value={status} onValueChange={(v) => v && setStatus(v as Status)}>
              {STATUSES.map((s) => <ToggleGroupItem key={s} value={s} className="flex-none px-3">{t.deadlines.status[s]}</ToggleGroupItem>)}
            </ToggleGroup>
            <Label className="flex items-center gap-2 text-sm">
              <Checkbox checked={pinned} onCheckedChange={(v) => setPinned(v === true)} />{f.pinned}
            </Label>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="deadline-notes">{f.notes}</Label>
            <Textarea id="deadline-notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={LIMITS.notes} rows={3} />
          </div>
          <DialogFooter className="items-center">
            {item && (
              <div className="flex gap-1 sm:mr-auto">
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button type="button" variant="ghost" size="icon" aria-label={f.delete}><Trash2 className="size-4" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{f.deleteTitle}</AlertDialogTitle>
                      <AlertDialogDescription>{f.deleteDesc}</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{f.cancel}</AlertDialogCancel>
                      <AlertDialogAction onClick={onDelete}>{f.delete}</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <Button asChild variant="ghost" size="icon">
                  <a href={item.url} target="_blank" rel="noreferrer" aria-label={f.openInNotion}><ExternalLink className="size-4" /></a>
                </Button>
              </div>
            )}
            <Button type="button" variant="outline" onClick={onClose}>{f.cancel}</Button>
            <Button type="submit" disabled={saving}>{saving ? f.saving : f.save}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

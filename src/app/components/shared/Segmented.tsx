import type { LucideIcon } from 'lucide-react';
import { cn } from '../ui/utils';

interface SegmentedProps<Value extends string> {
  /** What is being chosen, for screen readers. */
  label: string;
  value: Value | undefined;
  options: { value: Value; label: string; icon?: LucideIcon }[];
  onChange: (value: Value) => void;
  /** `sm` is for small panels. */
  size?: 'sm' | 'md';
  className?: string;
}

/** A row of buttons of which one is chosen. */
export function Segmented<Value extends string>({ label, value, options, onChange, size = 'md', className }: SegmentedProps<Value>) {
  return (
    <div role="group" aria-label={label} className={cn('flex items-center gap-1 rounded-lg bg-muted p-1', className)}>
      {options.map(({ value: option, label: name, icon: Icon }) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            'flex flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-normal text-muted-foreground transition-colors',
            'aria-pressed:bg-background aria-pressed:font-medium aria-pressed:text-brand aria-pressed:shadow-sm',
            size === 'sm' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-sm',
          )}
        >
          {Icon && <Icon className="size-3.5" />}
          {name}
        </button>
      ))}
    </div>
  );
}

import type { ReactNode } from 'react';
import { Avatar, AvatarImage, AvatarFallback } from '../ui/avatar';
import { useI18n } from '../../context/i18n';
import { formatDate } from '../../lib/formatDate';
import type { Author } from '../../data/posts';

interface AuthorMetaProps {
  author: Author;
  date: string;
  readTime: number;
  /** Extra items for the end of the row, e.g. the update history. */
  children?: ReactNode;
}

export function AuthorMeta({ author, date, readTime, children }: AuthorMetaProps) {
  const { locale, t } = useI18n();
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Avatar className="size-6 sm:size-7 shrink-0">
        <AvatarImage src={author.avatarUrl} alt={author.name} />
        <AvatarFallback className="text-xs">{author.initials}</AvatarFallback>
      </Avatar>
      <span style={{ color: 'var(--foreground)' }} className="text-sm">
        {author.name}
      </span>
      <span style={{ color: 'var(--muted-foreground)' }} className="text-sm">·</span>
      <span style={{ color: 'var(--muted-foreground)' }} className="text-sm">
        {formatDate(date, locale)}
      </span>
      <span style={{ color: 'var(--muted-foreground)' }} className="text-sm">·</span>
      <span style={{ color: 'var(--muted-foreground)' }} className="text-sm">
        {t.minRead(readTime)}
      </span>
      {children}
    </div>
  );
}

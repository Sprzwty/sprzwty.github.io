import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { useI18n } from '../../context/i18n';
import { WrongPasswordError } from '../../lib/fitness/crypto';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

export interface GateCopy {
  title: string;
  lockedDesc: string;
  username: string;
  password: string;
  unlock: string;
  unlocking: string;
}

interface PasswordGateProps {
  /** Route name. Doubles as a stable login id so the OS password manager stores each gate as its own username+password pair. */
  account: string;
  copy: GateCopy;
  wrongPassword: string;
  onUnlock: (password: string) => Promise<void>;
}

/** `onUnlock` decrypts with the password and throws WrongPasswordError when it does not match. */
export function PasswordGate({ account, copy, wrongPassword, onUnlock }: PasswordGateProps) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Read the DOM value. Mobile autofill often fills the field without firing React onChange.
    const field = e.currentTarget.elements.namedItem('password') as HTMLInputElement;
    setError(null);
    setBusy(true);
    try {
      await onUnlock(field.value);
    } catch (err) {
      const isWrong = err instanceof WrongPasswordError;
      if (!isWrong) console.error(err);
      setError(isWrong ? wrongPassword : t.loadError.desc);
      field.select(); // ready to type it again
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      method="post"
      action={`#/${account}`}
      autoComplete="on"
      onSubmit={submit}
      className="max-w-sm mx-auto flex flex-col gap-4 rounded-xl border bg-card p-6"
    >
      <div className="flex items-center gap-2" style={{ color: 'var(--foreground)' }}>
        <Lock className="size-4" />
        <span className="font-medium">{copy.title}</span>
      </div>
      <p className="text-sm" style={{ color: 'var(--muted-foreground)', lineHeight: '1.6' }}>{copy.lockedDesc}</p>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${account}-username`}>{copy.username}</Label>
        <Input
          id={`${account}-username`}
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={account}
          readOnly
          style={{ color: 'var(--muted-foreground)' }}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${account}-password`}>{copy.password}</Label>
        <Input
          id={`${account}-password`}
          name="password"
          type="password"
          autoComplete="current-password"
          autoFocus
          required
          aria-invalid={error !== null}
          aria-describedby={error ? `${account}-error` : undefined}
        />
      </div>
      {error && <p id={`${account}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? copy.unlocking : copy.unlock}</Button>
    </form>
  );
}

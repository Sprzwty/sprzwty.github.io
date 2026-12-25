import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { smoothScroll } from '../../lib/motion';

export function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      className="fixed top-0 left-0 z-[60] h-0.5 bg-brand"
      style={{ width: `${progress * 100}%` }}
      aria-hidden="true"
    />
  );
}

export function BackToTop({ label }: { label: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 480);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  const goToTop = () => {
    window.scrollTo({ top: 0, behavior: smoothScroll() });
    // The button disappears at the top and would take the keyboard focus with it.
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  return (
    <button
      type="button"
      aria-label={label}
      className="fixed bottom-5 right-5 z-40 size-10 rounded-full bg-brand text-primary-foreground shadow-lg flex items-center justify-center"
      onClick={goToTop}
    >
      <ArrowUp className="size-4" />
    </button>
  );
}

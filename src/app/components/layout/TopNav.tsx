import { Link, useLocation } from 'react-router';
import { PenLine, Menu, X, Settings } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { useEffect, useRef, useState } from 'react';
import { SearchBar } from './SearchBar';
import { AccentColorPicker } from './AccentColorPicker';
import { ModeToggle, ThemeChoice } from './ModeToggle';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useI18n } from '../../context/i18n';

export function TopNav() {
  const { pathname, key: pageKey } = useLocation();
  const { t } = useI18n();
  const [menuPage, setMenuPage] = useState<string | null>(null);
  const mobileOpen = menuPage === pageKey; // so every page change closes the menu, also Back
  const menuRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !menuButtonRef.current?.contains(target)) setMenuPage(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setMenuPage(null);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const navLinks = [
    { label: t.nav.home, to: '/' },
    { label: t.nav.articles, to: '/articles' },
    { label: t.nav.life, to: '/life' },
    { label: t.deadlines.title, to: '/deadlines' },
    { label: t.nav.about, to: '/about' },
    { label: t.nav.contact, to: '/contact' },
  ];

  const isActive = (to: string) =>
    to === '/' ? pathname === '/' : pathname.startsWith(to);

  return (
    <header className="sticky top-0 z-50 bg-background border-b border-border">
      <div className="site-container h-14 sm:h-16 flex items-center justify-between gap-2">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 shrink-0">
          <PenLine className="size-4 sm:size-5 transition-colors" style={{ color: 'var(--brand)' }} />
          <span
            style={{ color: 'var(--foreground)', fontWeight: 'var(--font-weight-medium)' }}
            className="text-sm sm:text-base"
          >
            Wang Tongyu
          </span>
        </Link>

        {/* Desktop nav links */}
        <nav aria-label={t.nav.main} className="hidden lg:flex items-center gap-0.5">
          {navLinks.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              aria-current={isActive(to) ? 'page' : undefined}
              className="relative px-3 py-2 rounded-md text-sm transition-colors hover:bg-accent"
              style={{
                color: isActive(to) ? 'var(--brand)' : 'var(--muted-foreground)',
                fontWeight: isActive(to) ? 'var(--font-weight-medium)' : 'var(--font-weight-normal)',
              }}
            >
              {label}
            </Link>
          ))}
        </nav>

        {/* Right-side controls */}
        <div className="flex items-center gap-1">
          <SearchBar />
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-label={t.nav.settings}
                className="inline-flex items-center justify-center size-9 rounded-md transition-colors hover:bg-accent"
              >
                <Settings className="size-4 text-foreground" />
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" aria-label={t.nav.settings} className="w-80 p-4">
              <p className="mb-3 text-sm font-medium text-foreground">{t.theme.label}</p>
              <ThemeChoice />
              <hr className="my-4 border-border" />
              <AccentColorPicker />
            </PopoverContent>
          </Popover>
          <ModeToggle />
          <div className="hidden sm:flex">
            <LanguageSwitcher />
          </div>
          {/* Mobile hamburger */}
          <button
            ref={menuButtonRef}
            type="button"
            className="lg:hidden p-2 rounded-md hover:bg-accent transition-colors"
            onClick={() => setMenuPage(mobileOpen ? null : pageKey)}
            aria-label={t.nav.menu}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
          >
            {mobileOpen
              ? <X className="size-5" style={{ color: 'var(--foreground)' }} />
              : <Menu className="size-5" style={{ color: 'var(--foreground)' }} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      <nav
        ref={menuRef}
        id="mobile-menu"
        aria-label={t.nav.main}
        hidden={!mobileOpen}
        className="lg:hidden border-t border-border bg-background px-4 py-3 flex flex-col gap-1 max-h-[calc(100dvh-3.5rem)] overflow-y-auto"
      >
        {navLinks.map(({ label, to }) => (
          <Link
            key={to}
            to={to}
            aria-current={isActive(to) ? 'page' : undefined}
            className="px-3 py-2.5 rounded-md text-sm transition-colors hover:bg-accent"
            style={{
              color: isActive(to) ? 'var(--foreground)' : 'var(--muted-foreground)',
              fontWeight: isActive(to) ? 'var(--font-weight-medium)' : 'var(--font-weight-normal)',
            }}
          >
            {label}
          </Link>
        ))}
        <div className="pt-2 border-t border-border mt-1">
          <LanguageSwitcher />
        </div>
      </nav>
    </header>
  );
}

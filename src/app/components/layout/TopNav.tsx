import { Link, useLocation } from 'react-router';
import { PenLine, Menu, X, Settings } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { useState } from 'react';
import { SearchBar } from './SearchBar';
import { AccentColorPicker } from './AccentColorPicker';
import { ModeToggle } from './ModeToggle';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useI18n } from '../../context/i18n';

export function TopNav() {
  const { pathname } = useLocation();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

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
        <nav className="hidden lg:flex items-center gap-0.5">
          {navLinks.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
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
            <PopoverContent align="end" className="w-auto p-4">
              <AccentColorPicker />
            </PopoverContent>
          </Popover>
          <ModeToggle />
          <div className="hidden sm:flex">
            <LanguageSwitcher />
          </div>
          {/* Mobile hamburger */}
          <button
            className="lg:hidden p-2 rounded-md hover:bg-accent transition-colors"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen
              ? <X className="size-5" style={{ color: 'var(--foreground)' }} />
              : <Menu className="size-5" style={{ color: 'var(--foreground)' }} />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-border bg-background px-4 py-3 flex flex-col gap-1">
          {navLinks.map(({ label, to }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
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
        </div>
      )}
    </header>
  );
}

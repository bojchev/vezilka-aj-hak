import {
  AlertTriangle,
  Home,
  Menu,
  MessageSquare,
  Mic,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { PageRoute } from '../types';

interface NavItem {
  id: PageRoute;
  label: string;
  icon: typeof Home;
  isEmergency?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Почетна', icon: Home },
  { id: 'profile', label: 'Мој профил', icon: User },
  { id: 'training', label: 'Обука на говор', icon: Mic },
  { id: 'communicate', label: 'Комуникација', icon: MessageSquare },
  { id: 'emergency', label: 'Итна помош', icon: AlertTriangle, isEmergency: true },
  { id: 'settings', label: 'Поставки', icon: Settings },
];

export function Navbar() {
  const { currentRoute, navigate, profile } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (route: PageRoute) => {
    navigate(route);
    setMobileOpen(false);
  };

  return (
    <>
      <header
        className="sticky top-0 z-40 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-page) 90%, transparent)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Logo */}
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-opacity hover:opacity-85"
            aria-label="Глас — Почетна страница"
          >
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
              style={{ backgroundColor: 'var(--brand-red)' }}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-5 w-5"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              >
                <path d="M4 12v0" />
                <path d="M8 8v8" />
                <path d="M12 5v14" />
                <path d="M16 8v8" />
                <path d="M20 12v0" />
              </svg>
            </span>
            <div>
              <span
                className="font-display block text-xl font-extrabold leading-none"
                style={{ color: 'var(--text-primary)' }}
              >
                Глас
              </span>
              <span className="block text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                {profile ? `Профил: ${profile.name}` : 'Персонализиран асистент'}
              </span>
            </div>
          </button>

          {/* Desktop navigation */}
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Главна навигација">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentRoute === item.id;

              if (item.isEmergency) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="ml-1 inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-bold text-white shadow-sm transition-transform active:scale-95 xl:px-4 xl:text-sm"
                    style={{
                      backgroundColor: active ? '#991B1B' : 'var(--brand-red)',
                      boxShadow: active ? '0 0 0 3px var(--brand-red-ring)' : undefined,
                    }}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-2 text-[13px] font-semibold transition-colors xl:px-3.5 xl:text-sm"
                  style={{
                    backgroundColor: active ? 'var(--bg-accent-soft)' : 'transparent',
                    color: active ? 'var(--brand-red)' : 'var(--text-secondary)',
                  }}
                  aria-current={active ? 'page' : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label={mobileOpen ? 'Затвори мени' : 'Отвори мени'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown menu */}
        {mobileOpen && (
          <nav
            className="border-t px-4 py-3 lg:hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
            aria-label="Мобилна навигација"
          >
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="flex min-h-[52px] items-center gap-3 rounded-2xl px-4 py-3 text-left text-base font-bold transition-colors"
                    style={{
                      backgroundColor: item.isEmergency
                        ? 'var(--brand-red)'
                        : active
                          ? 'var(--bg-accent-soft)'
                          : 'var(--bg-surface-muted)',
                      color: item.isEmergency
                        ? '#FFFFFF'
                        : active
                          ? 'var(--brand-red)'
                          : 'var(--text-primary)',
                    }}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Mobile bottom quick bar for one-thumb emergency & communication access */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t px-2 py-2 lg:hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {(['home', 'training', 'communicate', 'emergency'] as PageRoute[]).map((routeId) => {
          const item = NAV_ITEMS.find((n) => n.id === routeId)!;
          const Icon = item.icon;
          const active = currentRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className="flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-bold"
              style={{
                backgroundColor: item.isEmergency
                  ? 'var(--brand-red)'
                  : active
                    ? 'var(--bg-accent-soft)'
                    : 'transparent',
                color: item.isEmergency
                  ? '#FFFFFF'
                  : active
                    ? 'var(--brand-red)'
                    : 'var(--text-secondary)',
              }}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

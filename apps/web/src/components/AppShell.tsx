import type { SupportedLocale } from '@influence-ai/shared';
import { LogIn, LogOut, UserCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '../lib/auth';
import { COPY } from '../lib/i18n';
import { NAV_ITEMS, type RouteKey } from '../lib/routes';
import { StatusIndicator, type HonestStatusKind } from './StatusIndicator';

interface AppShellProps {
  readonly activeRoute: RouteKey;
  readonly onNavigate: (route: RouteKey) => void;
  readonly locale: SupportedLocale;
  readonly onToggleLocale: () => void;
  readonly healthStatus: HonestStatusKind;
  readonly networkOnline?: boolean;
  readonly children: ReactNode;
}

export function AppShell({
  activeRoute,
  onNavigate,
  locale,
  onToggleLocale,
  healthStatus,
  networkOnline = true,
  children,
}: AppShellProps) {
  const t = COPY[locale];
  const { user, logout } = useAuth();
  const sidebarItems = NAV_ITEMS.filter((item) => item.sidebarVisible);
  const mobileItems = NAV_ITEMS.filter((item) => item.mobilePrimary);

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-[var(--border)] bg-[var(--surface)] lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-[var(--border)] px-5">
          <img src="/icon.svg" alt="INFLUENCE AI mark" className="h-8 w-8 rounded-lg" />
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight">INFLUENCE AI</div>
            <div className="text-[11px] text-[var(--ink-tertiary)]">India-first OS · INR</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.key;
            return (
              <button
                key={item.key}
                id={`nav-desktop-${item.key}`}
                type="button"
                onClick={() => {
                  onNavigate(item.key);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[var(--ink)] text-white'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t[item.labelKey]}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-[var(--border)] p-4 text-xs">
          {user ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-2.5">
              <button
                type="button"
                onClick={() => {
                  onNavigate('account');
                }}
                className="flex min-w-0 items-center gap-2 text-left"
              >
                <UserCircle className="h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[var(--ink)]">{user.displayName}</div>
                  <div className="truncate text-[10px] uppercase tracking-wider text-[var(--ink-tertiary)]">
                    {user.role.replace('_', ' ')}
                  </div>
                </div>
              </button>
              <button
                id="btn-sidebar-logout"
                type="button"
                onClick={() => {
                  void logout().then(() => {
                    onNavigate('auth');
                  });
                }}
                title={t.signOut}
                aria-label={t.signOut}
                className="rounded-lg p-1.5 text-[var(--ink-tertiary)] hover:bg-[var(--surface-muted)] hover:text-[var(--danger)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              id="btn-sidebar-signin"
              type="button"
              onClick={() => {
                onNavigate('auth');
              }}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] text-xs font-semibold text-white transition-colors hover:bg-[var(--accent)]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.signIn}</span>
            </button>
          )}

          <div className="flex items-center justify-between text-[var(--ink-tertiary)]">
            <span>API Status</span>
            <button
              type="button"
              onClick={() => {
                onNavigate('health');
              }}
              className="rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <StatusIndicator status={healthStatus} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-h-screen flex-col lg:pl-60">
        <header className="safe-top sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--canvas)]/95 backdrop-blur-sm">
          <div className="flex h-14 items-center justify-between px-4 sm:h-16 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 lg:hidden">
              <img src="/icon.svg" alt="INFLUENCE AI mark" className="h-7 w-7 rounded-md" />
              <span className="text-sm font-bold tracking-tight">INFLUENCE AI</span>
            </div>

            <div className="hidden items-center gap-2 text-xs text-[var(--ink-tertiary)] lg:flex">
              <span className="font-mono-tabular">v0.4.0</span>
              <span>·</span>
              <span>Default currency: ₹ INR</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                id="btn-locale-toggle"
                type="button"
                onClick={onToggleLocale}
                className="inline-flex h-8 items-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                aria-label="Toggle interface language between English and Hinglish"
              >
                {locale === 'en-IN' ? 'EN / Hinglish' : 'Hinglish / EN'}
              </button>
              {user ? (
                <button
                  id="btn-header-account"
                  type="button"
                  onClick={() => {
                    onNavigate('account');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] lg:hidden"
                >
                  <UserCircle className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span className="max-w-[80px] truncate">{user.displayName}</span>
                </button>
              ) : (
                <button
                  id="btn-header-signin"
                  type="button"
                  onClick={() => {
                    onNavigate('auth');
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--ink)] px-2.5 text-xs font-semibold text-white lg:hidden"
                >
                  <span>{t.signIn}</span>
                </button>
              )}
            </div>
          </div>
          {!networkOnline ? (
            <div
              role="status"
              className="border-t border-[#fca5a5] bg-[#fef2f2] px-4 py-1.5 text-center text-xs font-medium text-[#991b1b]"
            >
              No internet connection detected. Live server actions are unavailable until you
              reconnect.
            </div>
          ) : null}
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Android-first Mobile Bottom Tab Bar */}
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = activeRoute === item.key;
            return (
              <button
                key={item.key}
                id={`nav-mobile-${item.key}`}
                type="button"
                onClick={() => {
                  onNavigate(item.key);
                }}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium transition-colors ${
                  active ? 'text-[var(--accent)]' : 'text-[var(--ink-tertiary)]'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate">
                  {item.key === 'health' ? 'Health' : t[item.labelKey]}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

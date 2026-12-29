import type { HealthResponse, PlatformMeta, SupportedLocale } from '@influence-ai/shared';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { HonestStatusKind } from './components/StatusIndicator';
import { fetchHealth, fetchMeta } from './lib/api';
import { AuthProvider } from './lib/auth';
import { NAV_ITEMS, type RouteKey } from './lib/routes';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { AgentsPage } from './pages/AgentsPage';
import { AuthPage } from './pages/AuthPage';
import { BrandPage } from './pages/BrandPage';
import { CreatorPage } from './pages/CreatorPage';
import { HealthPage } from './pages/HealthPage';
import { OverviewPage } from './pages/OverviewPage';
import { StudioPage } from './pages/StudioPage';

function routeFromPathname(pathname: string): RouteKey {
  const match = NAV_ITEMS.find((item) => item.path === pathname);
  return match ? match.key : 'overview';
}

function pathnameFromRoute(route: RouteKey): string {
  return NAV_ITEMS.find((item) => item.key === route)?.path ?? '/';
}

function AppContent() {
  const [route, setRoute] = useState<RouteKey>(() => routeFromPathname(window.location.pathname));
  const [locale, setLocale] = useState<SupportedLocale>('en-IN');

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [meta, setMeta] = useState<PlatformMeta | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStatus = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    Promise.all([fetchHealth(signal), fetchMeta(signal)])
      .then(([healthRes, metaRes]) => {
        setHealth(healthRes.data);
        setMeta(metaRes.data);
        setRequestId(healthRes.requestId);
        setLatencyMs(healthRes.latencyMs);
        setHttpStatus(healthRes.httpStatus);
        setError(null);
      })
      .catch((err: unknown) => {
        if (signal?.aborted) return;
        setHealth(null);
        setMeta(null);
        setRequestId(null);
        setLatencyMs(null);
        setHttpStatus(null);
        setError(err instanceof Error ? err.message : 'Network error reaching backend API.');
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadStatus(controller.signal);
    const onPopState = (): void => {
      setRoute(routeFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      controller.abort();
      window.removeEventListener('popstate', onPopState);
    };
  }, [loadStatus]);

  const handleNavigate = (next: RouteKey): void => {
    setRoute(next);
    const targetPath = pathnameFromRoute(next);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0 });
  };

  const healthStatus: HonestStatusKind = error
    ? 'offline'
    : loading && !health
      ? 'checking'
      : health
        ? health.status
        : 'offline';

  return (
    <AppShell
      activeRoute={route}
      onNavigate={handleNavigate}
      locale={locale}
      onToggleLocale={() => {
        setLocale((prev) => (prev === 'en-IN' ? 'hi-Latn-IN' : 'en-IN'));
      }}
      healthStatus={healthStatus}
    >
      {route === 'overview' ? (
        <OverviewPage
          locale={locale}
          health={health}
          healthError={error}
          healthStatus={healthStatus}
          meta={meta}
          onNavigate={handleNavigate}
        />
      ) : null}
      {route === 'auth' ? <AuthPage locale={locale} onNavigate={handleNavigate} /> : null}
      {route === 'brands' ? <BrandPage locale={locale} onNavigate={handleNavigate} /> : null}
      {route === 'creators' ? <CreatorPage locale={locale} onNavigate={handleNavigate} /> : null}
      {route === 'agents' ? <AgentsPage onNavigate={handleNavigate} /> : null}
      {route === 'studio' ? <StudioPage /> : null}
      {route === 'admin' ? <AdminPage /> : null}
      {route === 'account' ? <AccountPage onNavigate={handleNavigate} /> : null}
      {route === 'health' ? (
        <HealthPage
          locale={locale}
          health={health}
          meta={meta}
          requestId={requestId}
          latencyMs={latencyMs}
          httpStatus={httpStatus}
          error={error}
          loading={loading}
          healthStatus={healthStatus}
          onRefresh={() => {
            loadStatus();
          }}
        />
      ) : null}
    </AppShell>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

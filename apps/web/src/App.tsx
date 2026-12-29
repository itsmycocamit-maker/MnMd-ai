import type { HealthResponse, PlatformMeta, SupportedLocale } from '@influence-ai/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from './components/AppShell';
import type { HonestStatusKind } from './components/StatusIndicator';
import { fetchHealth, fetchMeta } from './lib/api';
import { AuthProvider, useAuth } from './lib/auth';
import { registerNativeListeners } from './lib/native';
import { NAV_ITEMS, type RouteKey } from './lib/routes';
import { isBackendConfigured, isNativeApp } from './lib/runtime-config';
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
  const { refreshMe } = useAuth();
  const [route, setRoute] = useState<RouteKey>(() => routeFromPathname(window.location.pathname));
  const routeStackRef = useRef<RouteKey[]>([]);
  const routeRef = useRef<RouteKey>(route);
  const [locale, setLocale] = useState<SupportedLocale>('en-IN');
  const [networkOnline, setNetworkOnline] = useState(true);

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [meta, setMeta] = useState<PlatformMeta | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const loadStatus = useCallback((signal?: AbortSignal) => {
    if (!isBackendConfigured()) {
      setHealth(null);
      setMeta(null);
      setRequestId(null);
      setLatencyMs(null);
      setHttpStatus(null);
      setError(
        'No backend API URL is configured in this APK yet. Open System Health to connect your HTTPS server or local dev backend.',
      );
      setLoading(false);
      return;
    }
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

  const handleNavigate = useCallback((next: RouteKey, pushHistory = true): void => {
    if (pushHistory && routeRef.current !== next) {
      routeStackRef.current.push(routeRef.current);
      if (routeStackRef.current.length > 20) {
        routeStackRef.current.shift();
      }
    }
    setRoute(next);
    const targetPath = pathnameFromRoute(next);
    if (!isNativeApp() && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadStatus(controller.signal);

    const onPopState = (): void => {
      setRoute(routeFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);

    const cleanupNative = registerNativeListeners({
      onBackButton: () => {
        const previous = routeStackRef.current.pop();
        if (previous) {
          setRoute(previous);
          window.scrollTo({ top: 0 });
          return true;
        }
        if (routeRef.current !== 'overview') {
          setRoute('overview');
          window.scrollTo({ top: 0 });
          return true;
        }
        return false;
      },
      onNetworkChange: (connected) => {
        setNetworkOnline((wasConnected) => {
          if (connected && !wasConnected) {
            loadStatus();
          }
          return connected;
        });
      },
    });

    return () => {
      controller.abort();
      window.removeEventListener('popstate', onPopState);
      cleanupNative();
    };
  }, [loadStatus]);

  const handleBackendUrlChanged = useCallback(() => {
    loadStatus();
    void refreshMe();
  }, [loadStatus, refreshMe]);

  const healthStatus: HonestStatusKind = !networkOnline
    ? 'offline'
    : error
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
      networkOnline={networkOnline}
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
          onBackendUrlChanged={handleBackendUrlChanged}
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

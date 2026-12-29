import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export interface NativeBridgeCallbacks {
  readonly onBackButton: () => boolean;
  readonly onNetworkChange: (connected: boolean) => void;
}

export async function initNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    return;
  }

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: '#F7F5F0' });
    await StatusBar.setStyle({ style: Style.Light });
  } catch {
    // Non-fatal on older WebView/OEM skins.
  }

  try {
    await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
    await Keyboard.setScroll({ isDisabled: false });
  } catch {
    // Ignore if unavailable.
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 220 });
  } catch {
    // Ignore if splash screen already hidden.
  }
}

export function registerNativeListeners(callbacks: NativeBridgeCallbacks): () => void {
  if (!Capacitor.isNativePlatform()) {
    const handleOnline = (): void => {
      callbacks.onNetworkChange(true);
    };
    const handleOffline = (): void => {
      callbacks.onNetworkChange(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    callbacks.onNetworkChange(navigator.onLine);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }

  let disposed = false;
  const cleanups: (() => void)[] = [];

  void Network.getStatus()
    .then((status) => {
      if (!disposed) callbacks.onNetworkChange(status.connected);
    })
    .catch(() => undefined);

  void Network.addListener('networkStatusChange', (status) => {
    if (!disposed) callbacks.onNetworkChange(status.connected);
  }).then((handle) => {
    cleanups.push(() => {
      void handle.remove();
    });
  });

  void CapApp.addListener('backButton', () => {
    const handledInternally = callbacks.onBackButton();
    if (!handledInternally) {
      void CapApp.minimizeApp();
    }
  }).then((handle) => {
    cleanups.push(() => {
      void handle.remove();
    });
  });

  // Ensure focused form fields scroll cleanly above Android soft keyboard.
  const handleFocusIn = (event: FocusEvent): void => {
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      window.setTimeout(() => {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 280);
    }
  };
  document.addEventListener('focusin', handleFocusIn);
  cleanups.push(() => {
    document.removeEventListener('focusin', handleFocusIn);
  });

  // Route external http(s) links to Chrome Custom Tabs rather than trapping user in WebView.
  const handleLinkClick = (event: MouseEvent): void => {
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const rawHref = anchor.getAttribute('href') ?? '';
    if (!rawHref.startsWith('http://') && !rawHref.startsWith('https://')) return;
    try {
      const targetUrl = new URL(rawHref);
      if (targetUrl.origin !== window.location.origin) {
        event.preventDefault();
        void Browser.open({ url: targetUrl.toString() });
      }
    } catch {
      // Ignore malformed URLs.
    }
  };
  document.addEventListener('click', handleLinkClick);
  cleanups.push(() => {
    document.removeEventListener('click', handleLinkClick);
  });

  return () => {
    disposed = true;
    for (const fn of cleanups) {
      fn();
    }
  };
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!url.startsWith('https://') && !url.startsWith('http://')) {
    return;
  }
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

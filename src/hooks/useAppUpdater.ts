import { useCallback, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

export type UpdateCheckStatus =
  | 'idle'
  | 'checking'
  | 'up-to-date'
  | 'update-available'
  | 'offline'
  | 'error';

const AUTO_CHECK_INTERVAL_MS = 5 * 60 * 1000;

async function fetchAndUpdateSW(
  swUrl: string | null,
  registration: ServiceWorkerRegistration
): Promise<'waiting' | 'updated' | 'up-to-date'> {
  if (registration.waiting) {
    return 'waiting';
  }

  if (swUrl) {
    // Bypass GitHub Pages' 10-minute HTTP cache and aggressive mobile browser caching on sw.js
    const resp = await fetch(swUrl, {
      cache: 'no-store',
      headers: {
        cache: 'no-store',
        'cache-control': 'no-cache',
      },
    });
    if (!resp.ok) {
      throw new Error(`Service worker check failed (${resp.status})`);
    }
  }

  await registration.update();

  if (registration.waiting) {
    return 'waiting';
  }

  const installing = registration.installing;
  if (installing) {
    await new Promise<void>((resolve) => {
      const done = () => resolve();
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' || installing.state === 'redundant') {
          done();
        }
      });
      window.setTimeout(done, 8000);
    });
    if (registration.waiting) {
      return 'waiting';
    }
    return 'updated';
  }

  return 'up-to-date';
}

export function formatBuildLabel(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function useAppUpdater() {
  const swUrlRef = useRef<string | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const checkingRef = useRef(false);

  const [dismissed, setDismissed] = useState(false);
  const [checkStatus, setCheckStatus] = useState<UpdateCheckStatus>('idle');
  const [isClearingCache, setIsClearingCache] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      swUrlRef.current = swUrl;
      registrationRef.current = registration ?? null;

      if (!registration) return;

      // Immediately check for a newer deploy when online (bypasses GitHub Pages HTTP cache)
      if (navigator.onLine) {
        void fetchAndUpdateSW(swUrl, registration)
          .then((result) => {
            if (result === 'waiting') {
              setNeedRefresh(true);
              setDismissed(false);
              setCheckStatus('update-available');
            }
          })
          .catch(() => {
            // Silently ignore background check errors (e.g. offline/dev server)
          });
      }
    },
    onNeedRefresh() {
      setDismissed(false);
      setCheckStatus('update-available');
    },
  });

  const runSilentUpdateCheck = useCallback(async () => {
    const registration = registrationRef.current;
    if (!registration || !navigator.onLine || checkingRef.current) return;
    checkingRef.current = true;
    try {
      const result = await fetchAndUpdateSW(swUrlRef.current, registration);
      if (result === 'waiting') {
        setNeedRefresh(true);
        setDismissed(false);
        setCheckStatus('update-available');
      }
    } catch {
      // Ignore silent background errors
    } finally {
      checkingRef.current = false;
    }
  }, [setNeedRefresh]);

  // Automatically re-check when reopening the PWA from background, coming back online, or periodically
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void runSilentUpdateCheck();
      }
    };
    const handleOnline = () => {
      void runSilentUpdateCheck();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runSilentUpdateCheck();
      }
    }, AUTO_CHECK_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      window.clearInterval(interval);
    };
  }, [runSilentUpdateCheck]);

  // Reset status when needRefresh becomes true
  useEffect(() => {
    if (needRefresh) {
      setCheckStatus('update-available');
      setDismissed(false);
    }
  }, [needRefresh]);

  const checkForUpdate = useCallback(async () => {
    if (!navigator.onLine) {
      setCheckStatus('offline');
      return;
    }
    if (needRefresh) {
      setCheckStatus('update-available');
      setDismissed(false);
      return;
    }

    setCheckStatus('checking');
    try {
      let registration = registrationRef.current;
      if (!registration && 'serviceWorker' in navigator) {
        registration = (await navigator.serviceWorker.getRegistration()) ?? null;
        registrationRef.current = registration;
      }

      if (!registration) {
        // No service worker active — refresh page cache directly
        await fetch(window.location.href, { cache: 'reload' }).catch(() => undefined);
        window.location.reload();
        return;
      }

      const result = await fetchAndUpdateSW(swUrlRef.current, registration);
      if (result === 'waiting') {
        setNeedRefresh(true);
        setDismissed(false);
        setCheckStatus('update-available');
      } else {
        setCheckStatus('up-to-date');
      }
    } catch {
      setCheckStatus('error');
    }
  }, [needRefresh, setNeedRefresh]);

  const applyUpdate = useCallback(async () => {
    await updateServiceWorker(true);
  }, [updateServiceWorker]);

  const clearCacheAndReload = useCallback(async () => {
    if (!navigator.onLine) {
      setCheckStatus('offline');
      return;
    }
    setIsClearingCache(true);
    try {
      // Only clears Cache Storage (HTML/JS/CSS/assets) and SW registration.
      // Saved shoot days, watermarks, and settings live in IndexedDB and stay intact.
      if ('caches' in window) {
        const keys = await window.caches.keys();
        await Promise.all(keys.map((key) => window.caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(registrations.map((reg) => reg.unregister()));
      }
      await fetch(window.location.href, { cache: 'reload' }).catch(() => undefined);
    } finally {
      window.location.reload();
    }
  }, []);

  return {
    needRefresh,
    showUpdateBanner: needRefresh && !dismissed,
    checkStatus,
    isClearingCache,
    buildLabel: formatBuildLabel(__APP_BUILD_TIME__),
    dismissBanner: () => setDismissed(true),
    checkForUpdate,
    applyUpdate,
    clearCacheAndReload,
  };
}

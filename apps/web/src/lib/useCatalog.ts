import { useEffect, useState } from 'react';
import type { PlatformCatalogState } from '@arcadex/types';
import {
  catalogService,
  createEmptyCatalogState,
  getOrCreateVisitorId,
  type RemotePlatformExtras,
} from '@arcadex/utilities';

function resolvePublicApiBase(): string {
  const configured = (import.meta.env.PUBLIC_API_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8787';
    }
  }
  return '';
}

let pageViewLoggedForPath = '';

/**
 * Reactive hook backed by the centralized catalogService.
 * Hydrates cleanly with an empty state during SSR so React never mismatches,
 * then syncs live published catalog & CMS data from the Cloudflare Worker API.
 */
export function useCatalog() {
  const [state, setState] = useState<PlatformCatalogState>(() => createEmptyCatalogState());
  const [extras, setExtras] = useState<RemotePlatformExtras>(() => catalogService.getExtras());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setState(catalogService.getState());
      setExtras(catalogService.getExtras());
    };
    sync();
    setReady(true);

    const apiBase = resolvePublicApiBase();
    void catalogService.hydrateFromApi(apiBase);

    if (typeof window !== 'undefined' && pageViewLoggedForPath !== window.location.pathname) {
      pageViewLoggedForPath = window.location.pathname;
      const { visitorId, isReturning } = getOrCreateVisitorId();
      fetch(`${apiBase}/api/public/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'page_view',
          visitorId,
          isReturning,
          path: window.location.pathname,
        }),
      }).catch(() => undefined);
    }

    return catalogService.subscribe(sync);
  }, []);

  return { state, extras, ready, service: catalogService, apiBase: resolvePublicApiBase() };
}

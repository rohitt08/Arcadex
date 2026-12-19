import { useEffect, useState } from 'react';
import type { PlatformCatalogState } from '@arcadex/types';
import { catalogService, createEmptyCatalogState } from '@arcadex/utilities';

/**
 * Reactive hook backed by the centralized catalogService.
 * Hydrates cleanly with an empty state during SSR so React never mismatches.
 */
export function useCatalog() {
  const [state, setState] = useState<PlatformCatalogState>(() => createEmptyCatalogState());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const sync = () => {
      setState(catalogService.getState());
    };
    sync();
    setReady(true);
    return catalogService.subscribe(sync);
  }, []);

  return { state, ready, service: catalogService };
}

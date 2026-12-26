import type {
  AdConfiguration,
  Category,
  DailyChallenge,
  Game,
  HomepageSection,
  PlatformCatalogState,
  SiteSettings,
} from '@arcadex/types';
import { DEFAULT_CATEGORIES } from './defaultCategories';
import { DEFAULT_GAMES } from './defaultGames';

const PLAYER_STORAGE_KEY = 'arcadex.player.v1';
const VISITOR_STORAGE_KEY = 'arcadex.visitor.v1';
const CHANGE_EVENT = 'arcadex:catalog-changed';

export type GameSortOption = 'newest' | 'popular' | 'title';

export interface GameQueryOptions {
  search?: string;
  categorySlug?: string;
  status?: Game['status'] | 'all';
  sort?: GameSortOption;
  featuredOnly?: boolean;
  trendingOnly?: boolean;
}

export interface RemotePlatformExtras {
  hydrated: boolean;
  sections: HomepageSection[];
  settings: SiteSettings | null;
  challenges: Array<DailyChallenge & { games?: { title: string; slug: string; thumbnail_url: string } }>;
  ads: {
    global: AdConfiguration | null;
    byGame: AdConfiguration[];
  };
}

interface StoredPlayerData {
  favorites: string[];
  recentlyPlayed: Array<{ gameId: string; playedAt: string }>;
  localPlayCounts: Record<string, number>;
}

let remoteGames: Game[] | null = null;
let remoteCategories: Category[] | null = null;
let remoteExtras: RemotePlatformExtras = {
  hydrated: false,
  sections: [],
  settings: null,
  challenges: [],
  ads: { global: null, byGame: [] },
};
let bootstrapPromise: Promise<void> | null = null;

function loadPlayerData(): StoredPlayerData {
  if (typeof window === 'undefined') {
    return { favorites: [], recentlyPlayed: [], localPlayCounts: {} };
  }
  try {
    const raw = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    if (!raw) return { favorites: [], recentlyPlayed: [], localPlayCounts: {} };
    const parsed = JSON.parse(raw) as Partial<StoredPlayerData>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      recentlyPlayed: Array.isArray(parsed.recentlyPlayed) ? parsed.recentlyPlayed : [],
      localPlayCounts:
        parsed.localPlayCounts && typeof parsed.localPlayCounts === 'object'
          ? parsed.localPlayCounts
          : {},
    };
  } catch {
    return { favorites: [], recentlyPlayed: [], localPlayCounts: {} };
  }
}

function savePlayerData(data: StoredPlayerData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  } catch {
    // Storage quota or privacy mode fallback: ignore silently
  }
}

export function getOrCreateVisitorId(): { visitorId: string; isReturning: boolean } {
  if (typeof window === 'undefined') return { visitorId: 'ssr', isReturning: false };
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing) return { visitorId: existing, isReturning: true };
    const created = `v_${crypto.randomUUID()}`;
    window.localStorage.setItem(VISITOR_STORAGE_KEY, created);
    return { visitorId: created, isReturning: false };
  } catch {
    return { visitorId: `v_ephemeral`, isReturning: false };
  }
}

/**
 * Centralized catalog & player preference service.
 * Hydrates live published games, categories, CMS sections, challenges, ads, and
 * site settings from the Worker API when configured, falling back gracefully to
 * local defaults + localStorage.
 */
export const catalogService = {
  changeEventName: CHANGE_EVENT,

  async hydrateFromApi(apiBaseUrl: string): Promise<void> {
    if (typeof window === 'undefined') return;
    if (bootstrapPromise) return bootstrapPromise;

    bootstrapPromise = (async () => {
      try {
        const res = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}/api/public/bootstrap`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          configured?: boolean;
          games?: Game[];
          categories?: Category[];
          sections?: HomepageSection[];
          settings?: SiteSettings | null;
          challenges?: RemotePlatformExtras['challenges'];
          ads?: RemotePlatformExtras['ads'];
        };
        if (data.configured) {
          remoteGames = Array.isArray(data.games) ? data.games : [];
          remoteCategories =
            Array.isArray(data.categories) && data.categories.length > 0 ? data.categories : null;
          remoteExtras = {
            hydrated: true,
            sections: data.sections ?? [],
            settings: data.settings ?? null,
            challenges: data.challenges ?? [],
            ads: data.ads ?? { global: null, byGame: [] },
          };
          window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
        }
      } catch {
        // Offline / API unconfigured fallback: keep defaults silently
      }
    })();

    return bootstrapPromise;
  },

  getExtras(): RemotePlatformExtras {
    return remoteExtras;
  },

  getState(): PlatformCatalogState {
    const player = loadPlayerData();
    const favSet = new Set(player.favorites);
    const sourceGames = remoteGames ?? DEFAULT_GAMES;
    const sourceCategories = remoteCategories ?? DEFAULT_CATEGORIES;

    const games = sourceGames.map((game) => ({
      ...game,
      playCount: game.playCount + (player.localPlayCounts[game.id] ?? 0),
      favoriteCount: game.favoriteCount + (favSet.has(game.id) ? 1 : 0),
    }));

    return {
      games,
      categories: sourceCategories.map((c) => ({ ...c })),
      favorites: player.favorites,
      recentlyPlayed: player.recentlyPlayed,
    };
  },

  subscribe(callback: () => void): () => void {
    if (typeof window === 'undefined') return () => undefined;
    const onLocalChange = () => callback();
    const onStorage = (event: StorageEvent) => {
      if (event.key === PLAYER_STORAGE_KEY) callback();
    };
    window.addEventListener(CHANGE_EVENT, onLocalChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onLocalChange);
      window.removeEventListener('storage', onStorage);
    };
  },

  getCategories(): Category[] {
    return [...this.getState().categories].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  getCategoryBySlug(slug: string): Category | undefined {
    return this.getState().categories.find((c) => c.slug === slug);
  },

  getCategoryById(id: string): Category | undefined {
    return this.getState().categories.find((c) => c.id === id);
  },

  getGames(options: GameQueryOptions = {}): Game[] {
    const state = this.getState();
    const {
      search = '',
      categorySlug,
      status = 'published',
      sort = 'newest',
      featuredOnly = false,
      trendingOnly = false,
    } = options;

    let list = [...state.games];

    if (status !== 'all') {
      list = list.filter((g) => g.status === status);
    }

    if (categorySlug && categorySlug !== 'all') {
      const category = state.categories.find((c) => c.slug === categorySlug);
      if (!category) return [];
      list = list.filter((g) => g.categoryId === category.id);
    }

    if (featuredOnly) {
      list = list.filter((g) => g.isFeatured);
    }

    if (trendingOnly) {
      list = list.filter((g) => g.isTrending);
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.shortDescription.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }

    if (sort === 'popular') {
      list.sort((a, b) => b.playCount + b.favoriteCount * 3 - (a.playCount + a.favoriteCount * 3));
    } else if (sort === 'title') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      list.sort((a, b) => {
        const ta = new Date(a.publishedAt ?? a.createdAt).getTime();
        const tb = new Date(b.publishedAt ?? b.createdAt).getTime();
        return tb - ta;
      });
    }

    return list;
  },

  getGameBySlug(slug: string, includeDrafts = false): Game | undefined {
    return this.getState().games.find(
      (g) => g.slug === slug && (includeDrafts || g.status === 'published'),
    );
  },

  getRelatedGames(game: Game, limit = 4): Game[] {
    return this.getGames({ status: 'published' })
      .filter((g) => g.id !== game.id)
      .sort((a, b) => {
        const aSame = a.categoryId === game.categoryId ? 1 : 0;
        const bSame = b.categoryId === game.categoryId ? 1 : 0;
        if (aSame !== bSame) return bSame - aSame;
        return b.playCount - a.playCount;
      })
      .slice(0, limit);
  },

  getFavorites(): Game[] {
    const state = this.getState();
    const idSet = new Set(state.favorites);
    return state.games.filter((g) => idSet.has(g.id) && g.status === 'published');
  },

  isFavorite(gameId: string): boolean {
    return loadPlayerData().favorites.includes(gameId);
  },

  toggleFavorite(gameId: string): boolean {
    const player = loadPlayerData();
    const exists = player.favorites.includes(gameId);
    const nextFavorites = exists
      ? player.favorites.filter((id) => id !== gameId)
      : [gameId, ...player.favorites];
    savePlayerData({ ...player, favorites: nextFavorites });
    return !exists;
  },

  getRecentlyPlayed(): Array<{ game: Game; playedAt: string }> {
    const state = this.getState();
    const byId = new Map(state.games.map((g) => [g.id, g]));
    return state.recentlyPlayed
      .map((entry) => {
        const game = byId.get(entry.gameId);
        return game && game.status === 'published' ? { game, playedAt: entry.playedAt } : null;
      })
      .filter((x): x is { game: Game; playedAt: string } => x !== null);
  },

  recordPlay(gameId: string): void {
    const player = loadPlayerData();
    const now = new Date().toISOString();
    const nextRecent = [
      { gameId, playedAt: now },
      ...player.recentlyPlayed.filter((r) => r.gameId !== gameId),
    ].slice(0, 20);
    const nextCounts = {
      ...player.localPlayCounts,
      [gameId]: (player.localPlayCounts[gameId] ?? 0) + 1,
    };
    savePlayerData({
      ...player,
      recentlyPlayed: nextRecent,
      localPlayCounts: nextCounts,
    });
  },
};

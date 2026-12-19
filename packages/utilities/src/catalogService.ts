import type {
  AdminActivity,
  AdSlotSettings,
  Category,
  CategoryInput,
  Game,
  GameInput,
  PlatformCatalogState,
} from '@arcadex/types';
import { createEmptyCatalogState, generateId, slugify } from './helpers';

const STORAGE_KEY = 'arcadex.catalog.v1';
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

/**
 * Abstract data adapter so the local mock/localStorage store can be swapped
 * cleanly with Supabase queries without touching UI components.
 */
export interface CatalogStorageAdapter {
  load(): PlatformCatalogState;
  save(state: PlatformCatalogState): void;
}

function createBrowserStorageAdapter(): CatalogStorageAdapter {
  return {
    load() {
      if (typeof window === 'undefined') {
        return createEmptyCatalogState();
      }
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return createEmptyCatalogState();
        const parsed = JSON.parse(raw) as Partial<PlatformCatalogState>;
        const base = createEmptyCatalogState();
        return {
          games: Array.isArray(parsed.games) ? parsed.games : [],
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : base.categories,
          favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
          recentlyPlayed: Array.isArray(parsed.recentlyPlayed) ? parsed.recentlyPlayed : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
          adSettings: parsed.adSettings ? { ...base.adSettings, ...parsed.adSettings } : base.adSettings,
          registeredPlayersCount:
            typeof parsed.registeredPlayersCount === 'number' ? parsed.registeredPlayersCount : 0,
        };
      } catch {
        return createEmptyCatalogState();
      }
    },
    save(state) {
      if (typeof window === 'undefined') return;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
      } catch {
        // Storage quota or privacy mode fallback: ignore silently
      }
    },
  };
}

const adapter = createBrowserStorageAdapter();

function pushActivity(
  state: PlatformCatalogState,
  activity: Omit<AdminActivity, 'id' | 'timestamp'>,
): PlatformCatalogState {
  const entry: AdminActivity = {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    ...activity,
  };
  return {
    ...state,
    activities: [entry, ...state.activities].slice(0, 50),
  };
}

export const catalogService = {
  changeEventName: CHANGE_EVENT,

  getState(): PlatformCatalogState {
    return adapter.load();
  },

  resetToEmpty(): PlatformCatalogState {
    const empty = createEmptyCatalogState();
    adapter.save(empty);
    return empty;
  },

  subscribe(callback: () => void): () => void {
    if (typeof window === 'undefined') return () => undefined;
    const onLocalChange = () => callback();
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) callback();
    };
    window.addEventListener(CHANGE_EVENT, onLocalChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onLocalChange);
      window.removeEventListener('storage', onStorage);
    };
  },

  getCategories(): Category[] {
    return [...adapter.load().categories].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  getCategoryBySlug(slug: string): Category | undefined {
    return adapter.load().categories.find((c) => c.slug === slug);
  },

  getCategoryById(id: string): Category | undefined {
    return adapter.load().categories.find((c) => c.id === id);
  },

  getGames(options: GameQueryOptions = {}): Game[] {
    const state = adapter.load();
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
    const state = adapter.load();
    return state.games.find(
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

  upsertGame(input: GameInput, actor = 'Admin'): Game {
    const state = adapter.load();
    const now = new Date().toISOString();
    const cleanSlug = slugify(input.slug || input.title);
    const existingIndex = input.id ? state.games.findIndex((g) => g.id === input.id) : -1;

    const duplicateSlug = state.games.find(
      (g) => g.slug === cleanSlug && g.id !== input.id,
    );
    if (duplicateSlug) {
      throw new Error(`Slug "${cleanSlug}" is already used by another game.`);
    }

    let saved: Game;
    let nextGames: Game[];
    let actionLabel: string;

    if (existingIndex >= 0) {
      const existing = state.games[existingIndex];
      saved = {
        ...existing,
        ...input,
        slug: cleanSlug,
        publishedAt:
          input.status === 'published'
            ? existing.publishedAt ?? now
            : input.status === 'draft'
              ? null
              : existing.publishedAt,
        updatedAt: now,
      };
      nextGames = state.games.map((g, i) => (i === existingIndex ? saved : g));
      actionLabel = `Updated game (${saved.status})`;
    } else {
      saved = {
        id: generateId('game'),
        ...input,
        slug: cleanSlug,
        playCount: input.playCount ?? 0,
        favoriteCount: input.favoriteCount ?? 0,
        publishedAt: input.status === 'published' ? now : null,
        createdAt: now,
        updatedAt: now,
      };
      nextGames = [saved, ...state.games];
      actionLabel = `Created game (${saved.status})`;
    }

    const nextState = pushActivity(
      { ...state, games: nextGames },
      { actor, action: actionLabel, entityType: 'game', entityLabel: saved.title },
    );
    adapter.save(nextState);
    return saved;
  },

  deleteGame(id: string, actor = 'Admin'): void {
    const state = adapter.load();
    const target = state.games.find((g) => g.id === id);
    if (!target) return;
    const nextState = pushActivity(
      {
        ...state,
        games: state.games.filter((g) => g.id !== id),
        favorites: state.favorites.filter((fid) => fid !== id),
        recentlyPlayed: state.recentlyPlayed.filter((r) => r.gameId !== id),
      },
      { actor, action: 'Deleted game', entityType: 'game', entityLabel: target.title },
    );
    adapter.save(nextState);
  },

  toggleGamePublish(id: string, actor = 'Admin'): Game | undefined {
    const state = adapter.load();
    const target = state.games.find((g) => g.id === id);
    if (!target) return undefined;
    const nextStatus: Game['status'] = target.status === 'published' ? 'draft' : 'published';
    return this.upsertGame({ ...target, status: nextStatus }, actor);
  },

  toggleGameFeatured(id: string, actor = 'Admin'): Game | undefined {
    const state = adapter.load();
    const target = state.games.find((g) => g.id === id);
    if (!target) return undefined;
    return this.upsertGame({ ...target, isFeatured: !target.isFeatured }, actor);
  },

  upsertCategory(input: CategoryInput, actor = 'Admin'): Category {
    const state = adapter.load();
    const now = new Date().toISOString();
    const cleanSlug = slugify(input.slug || input.name);
    const existingIndex = input.id ? state.categories.findIndex((c) => c.id === input.id) : -1;

    const duplicate = state.categories.find(
      (c) => c.slug === cleanSlug && c.id !== input.id,
    );
    if (duplicate) {
      throw new Error(`Category slug "${cleanSlug}" already exists.`);
    }

    let saved: Category;
    let nextCategories: Category[];
    let actionLabel: string;

    if (existingIndex >= 0) {
      saved = {
        ...state.categories[existingIndex],
        ...input,
        slug: cleanSlug,
        updatedAt: now,
      };
      nextCategories = state.categories.map((c, i) => (i === existingIndex ? saved : c));
      actionLabel = 'Updated category';
    } else {
      saved = {
        id: generateId('cat'),
        ...input,
        slug: cleanSlug,
        createdAt: now,
        updatedAt: now,
      };
      nextCategories = [...state.categories, saved];
      actionLabel = 'Created category';
    }

    const nextState = pushActivity(
      { ...state, categories: nextCategories },
      { actor, action: actionLabel, entityType: 'category', entityLabel: saved.name },
    );
    adapter.save(nextState);
    return saved;
  },

  deleteCategory(id: string, actor = 'Admin'): void {
    const state = adapter.load();
    const target = state.categories.find((c) => c.id === id);
    if (!target) return;
    const usedByGame = state.games.some((g) => g.categoryId === id);
    if (usedByGame) {
      throw new Error('Cannot delete a category that still has games assigned to it.');
    }
    const nextState = pushActivity(
      { ...state, categories: state.categories.filter((c) => c.id !== id) },
      { actor, action: 'Deleted category', entityType: 'category', entityLabel: target.name },
    );
    adapter.save(nextState);
  },

  getFavorites(): Game[] {
    const state = adapter.load();
    const idSet = new Set(state.favorites);
    return state.games.filter((g) => idSet.has(g.id) && g.status === 'published');
  },

  isFavorite(gameId: string): boolean {
    return adapter.load().favorites.includes(gameId);
  },

  toggleFavorite(gameId: string): boolean {
    const state = adapter.load();
    const exists = state.favorites.includes(gameId);
    const nextFavorites = exists
      ? state.favorites.filter((id) => id !== gameId)
      : [gameId, ...state.favorites];
    const nextGames = state.games.map((g) =>
      g.id === gameId
        ? { ...g, favoriteCount: Math.max(0, g.favoriteCount + (exists ? -1 : 1)) }
        : g,
    );
    adapter.save({ ...state, favorites: nextFavorites, games: nextGames });
    return !exists;
  },

  getRecentlyPlayed(): Array<{ game: Game; playedAt: string }> {
    const state = adapter.load();
    const byId = new Map(state.games.map((g) => [g.id, g]));
    return state.recentlyPlayed
      .map((entry) => {
        const game = byId.get(entry.gameId);
        return game && game.status === 'published'
          ? { game, playedAt: entry.playedAt }
          : null;
      })
      .filter((x): x is { game: Game; playedAt: string } => x !== null);
  },

  recordPlay(gameId: string): void {
    const state = adapter.load();
    const now = new Date().toISOString();
    const nextRecent = [
      { gameId, playedAt: now },
      ...state.recentlyPlayed.filter((r) => r.gameId !== gameId),
    ].slice(0, 20);
    const nextGames = state.games.map((g) =>
      g.id === gameId ? { ...g, playCount: g.playCount + 1 } : g,
    );
    adapter.save({ ...state, recentlyPlayed: nextRecent, games: nextGames });
  },

  getAdSettings(): AdSlotSettings {
    return adapter.load().adSettings;
  },

  updateAdSettings(patch: Partial<AdSlotSettings>, actor = 'Admin'): AdSlotSettings {
    const state = adapter.load();
    const nextSettings: AdSlotSettings = {
      ...state.adSettings,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    const nextState = pushActivity(
      { ...state, adSettings: nextSettings },
      {
        actor,
        action: 'Updated advertising settings',
        entityType: 'settings',
        entityLabel: 'Ad Configuration',
      },
    );
    adapter.save(nextState);
    return nextSettings;
  },
};

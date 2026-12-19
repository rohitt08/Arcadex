import type { Achievement, AdSlotSettings, PlatformCatalogState } from '@arcadex/types';
import { DEFAULT_CATEGORIES } from './defaultCategories';

export const EMPTY_AD_SETTINGS: AdSlotSettings = {
  websiteAdsEnabled: false,
  h5GameAdsEnabled: false,
  adsensePublisherId: '',
  headerSlotId: '',
  sidebarSlotId: '',
  interstitialEnabled: false,
  rewardedAdsEnabled: false,
  frequencyCapMinutes: 5,
  consentBannerRequired: true,
  updatedAt: new Date(0).toISOString(),
};

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach-first-play',
    code: 'FIRST_SPARK',
    title: 'First Spark',
    description: 'Launch your very first published Arcadex game.',
    icon: 'Zap',
    xpReward: 50,
    requirementType: 'plays',
    requirementValue: 1,
    unlockedAt: null,
  },
  {
    id: 'ach-collector',
    code: 'COLLECTOR',
    title: 'Shelf Curator',
    description: 'Save 3 games to your favourites collection.',
    icon: 'Heart',
    xpReward: 100,
    requirementType: 'favorites',
    requirementValue: 3,
    unlockedAt: null,
  },
  {
    id: 'ach-explorer',
    code: 'GENRE_HOPPER',
    title: 'Genre Hopper',
    description: 'Play games across 4 different categories.',
    icon: 'Compass',
    xpReward: 150,
    requirementType: 'categories',
    requirementValue: 4,
    unlockedAt: null,
  },
  {
    id: 'ach-streak',
    code: 'DAILY_PLAYER',
    title: 'Daily Streak',
    description: 'Return and play 3 days in a row.',
    icon: 'Flame',
    xpReward: 200,
    requirementType: 'streak',
    requirementValue: 3,
    unlockedAt: null,
  },
];

export function createEmptyCatalogState(): PlatformCatalogState {
  return {
    games: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    favorites: [],
    recentlyPlayed: [],
    activities: [],
    adSettings: { ...EMPTY_AD_SETTINGS },
    registeredPlayersCount: 0,
  };
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function formatRelativeDate(iso: string | null | undefined): string {
  if (!iso) return 'Not published';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 100000)}`;
}

export function sanitizeText(value: string, maxLength = 2000): string {
  return value.replace(/[<>]/g, '').trim().slice(0, maxLength);
}

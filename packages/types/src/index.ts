export type GameStatus = 'draft' | 'published' | 'archived';

export type GameOrientation = 'landscape' | 'portrait' | 'responsive';

export type SupportedDevice = 'desktop' | 'mobile' | 'tablet';

export interface Game {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription: string;
  thumbnail: string;
  categoryId: string;
  gameUrl: string;
  gameVersion: string;
  orientation: GameOrientation;
  supportedDevices: SupportedDevice[];
  instructions: string;
  controls: string;
  status: GameStatus;
  isFeatured: boolean;
  isTrending: boolean;
  playCount: number;
  favoriteCount: number;
  tags: string[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  color: string;
  accentBg: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  totalPlays: number;
  totalPlaytimeSeconds: number;
  favoriteCount: number;
  streakDays: number;
  createdAt: string;
  updatedAt: string;
}

export interface Achievement {
  id: string;
  code: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  requirementType: 'plays' | 'favorites' | 'categories' | 'streak' | 'scores';
  requirementValue: number;
  unlockedAt?: string | null;
}

export interface GameSession {
  id: string;
  gameId: string;
  userId: string | null;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  deviceType: SupportedDevice;
}

export interface ScoreEntry {
  id: string;
  gameId: string;
  userId: string;
  score: number;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformCatalogState {
  games: Game[];
  categories: Category[];
  favorites: string[];
  recentlyPlayed: Array<{ gameId: string; playedAt: string }>;
}

export type GameStatus =
  | 'draft'
  | 'uploading'
  | 'processing'
  | 'testing'
  | 'published'
  | 'unpublished'
  | 'archived'
  | 'failed';

export type GameOrientation = 'landscape' | 'portrait' | 'responsive';

export type SupportedDevice = 'desktop' | 'mobile' | 'tablet';

export interface Game {
  id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription: string;
  thumbnail: string;
  coverImageUrl?: string;
  screenshots?: string[];
  previewVideoUrl?: string;
  categoryId: string;
  gameUrl: string;
  gameVersion: string;
  entryFile?: string;
  assetDirectory?: string;
  minScreenWidth?: number;
  minScreenHeight?: number;
  orientation: GameOrientation;
  supportedDevices: SupportedDevice[];
  instructions: string;
  controls: string;
  developerName?: string;
  status: GameStatus;
  isFeatured: boolean;
  isTrending: boolean;
  isNew?: boolean;
  ratingsEnabled?: boolean;
  leaderboardEnabled?: boolean;
  adsEnabled?: boolean;
  allowFullscreen?: boolean;
  guestPlayEnabled?: boolean;
  seoTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  ogImageUrl?: string;
  structuredData?: Record<string, unknown>;
  playCount: number;
  favoriteCount: number;
  tags: string[];
  publishedAt: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  iconUrl?: string;
  bannerUrl?: string;
  color: string;
  accentBg: string;
  sortOrder: number;
  isEnabled?: boolean;
  seoTitle?: string;
  seoDescription?: string;
  canonicalUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type UserAccountStatus = 'active' | 'suspended' | 'deleted';

export interface Profile {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl: string | null;
  bio: string;
  status?: UserAccountStatus;
  suspendedReason?: string;
  suspendedAt?: string | null;
  lastActiveAt?: string | null;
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
  visitorId?: string;
  countryCode?: string;
  browser?: string;
  levelsCompleted?: number;
  isReturning?: boolean;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  deviceType: SupportedDevice;
}

export interface ScoreEntry {
  id: string;
  gameId: string;
  userId: string;
  sessionId?: string | null;
  score: number;
  isFlagged?: boolean;
  flagReason?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformCatalogState {
  games: Game[];
  categories: Category[];
  favorites: string[];
  recentlyPlayed: Array<{ gameId: string; playedAt: string }>;
}

// ---------------------------------------------------------------------------
// Admin RBAC, Operations, Monetization, CMS, SEO & Analytics Contracts
// ---------------------------------------------------------------------------

export type AdminPermissionCode =
  | 'dashboard:read'
  | 'games:read'
  | 'games:write'
  | 'games:publish'
  | 'categories:manage'
  | 'users:read'
  | 'users:manage'
  | 'ads:read'
  | 'ads:manage'
  | 'analytics:read'
  | 'leaderboards:manage'
  | 'challenges:manage'
  | 'cms:manage'
  | 'seo:manage'
  | 'settings:manage'
  | 'admins:manage'
  | 'audit:read';

export interface AdminPermission {
  id: string;
  code: AdminPermissionCode;
  name: string;
  module: string;
  description: string;
}

export interface AdminRole {
  id: string;
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  permissions: AdminPermissionCode[];
  createdAt: string;
  updatedAt: string;
}

export type AdminAccountStatus = 'active' | 'suspended' | 'revoked';

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  permissions: AdminPermissionCode[];
  status: AdminAccountStatus;
  tokenValidAfter: string;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameVersion {
  id: string;
  gameId: string;
  version: string;
  r2Prefix: string;
  entryFile: string;
  fileCount: number;
  totalBytes: number;
  checksumSha256: string;
  validationStatus: 'uploading' | 'processing' | 'testing' | 'passed' | 'failed';
  validationNotes: string;
  isActive: boolean;
  createdBy: string | null;
  createdAt: string;
}

export interface AdConfiguration {
  id: string;
  scope: 'global' | 'game';
  gameId: string | null;
  monetizationEnabled: boolean;
  providerName: string;
  providerStatus: 'not_connected' | 'pending' | 'active' | 'disabled';
  interstitialEnabled: boolean;
  rewardedEnabled: boolean;
  displayEnabled: boolean;
  interstitialFrequency: number;
  cooldownSeconds: number;
  rewardedPlacements: string[];
  eligibleRewardTypes: string[];
  fallbackBehavior: 'skip' | 'house_promo' | 'disabled';
  excluded: boolean;
  updatedAt: string;
}

export interface DailyChallenge {
  id: string;
  title: string;
  gameId: string;
  gameTitle?: string;
  slotKey: string;
  instructions: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'expert';
  rewardType: string;
  rewardValue: number;
  rewardLabel: string;
  startsAt: string;
  endsAt: string;
  status: 'draft' | 'scheduled' | 'published' | 'ended';
  participationCount?: number;
  completionCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface HomepageSection {
  id: string;
  sectionKey: string;
  title: string;
  subtitle: string;
  sectionType:
    | 'hero'
    | 'featured'
    | 'trending'
    | 'new_releases'
    | 'categories'
    | 'promo_banner'
    | 'custom_games';
  sortOrder: number;
  isEnabled: boolean;
  config: Record<string, unknown>;
  updatedAt: string;
}

export interface SitePage {
  id: string;
  slug: string;
  title: string;
  contentHtml: string;
  draftHtml: string;
  seoTitle: string;
  metaDescription: string;
  status: 'draft' | 'published';
  updatedAt: string;
}

export interface SiteSettings {
  id: string;
  general: {
    siteName: string;
    logoUrl: string;
    faviconUrl: string;
    description: string;
    contactEmail: string;
    defaultLanguage: string;
    defaultTimezone: string;
  };
  platform: {
    maintenanceMode: boolean;
    guestPlayEnabled: boolean;
    registrationEnabled: boolean;
    ratingsEnabled: boolean;
    leaderboardsEnabled: boolean;
    fullscreenEnabled: boolean;
  };
  seo: {
    defaultTitle: string;
    defaultDescription: string;
    defaultOgImage: string;
    allowIndexing: boolean;
    robotsAllow: boolean;
  };
  appearance: {
    defaultTheme: 'dark' | 'light';
    primaryColor: string;
    accentColor: string;
    displayFont: string;
    bodyFont: string;
  };
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  adminId: string | null;
  adminEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  ipHash: string;
  userAgent: string;
  createdAt: string;
}

export interface DashboardOverview {
  range: { from: string; to: string; preset: string };
  kpis: {
    totalGames: number;
    publishedGames: number;
    draftGames: number;
    totalUsers: number;
    totalVisitors: number;
    totalPlays: number;
    todayPlays: number;
    totalSessions: number;
    estimatedAdRevenueUsd: number | null;
    reportedAdRevenueUsd: number | null;
  };
  integrations: {
    supabaseConfigured: boolean;
    r2Bound: boolean;
    adProviderStatus: string;
    adProviderName: string;
  };
  series: Array<{
    date: string;
    visitors: number;
    returningVisitors: number;
    newVisitors: number;
    plays: number;
    revenueUsd: number;
  }>;
  topGames: Array<{ id: string; title: string; slug: string; plays: number; categoryName: string }>;
  topCategories: Array<{ id: string; name: string; slug: string; plays: number; gameCount: number }>;
  devices: Array<{ name: string; count: number }>;
  countries: Array<{ code: string; count: number }>;
  recent: {
    publishedGames: Array<{ id: string; title: string; slug: string; publishedAt: string | null }>;
    users: Array<{ id: string; username: string; displayName: string; createdAt: string }>;
    adminActions: AuditLogEntry[];
    uploads: Array<{ id: string; gameId: string; version: string; validationStatus: string; createdAt: string }>;
  };
}

import type {
  AdConfiguration,
  AdminPermission,
  AdminPermissionCode,
  AdminRole,
  AuditLogEntry,
  Category,
  DailyChallenge,
  DashboardOverview,
  Game,
  GameVersion,
  HomepageSection,
  SitePage,
  SiteSettings,
} from '@arcadex/types';
import { DEFAULT_CATEGORIES, slugify } from '@arcadex/utilities';
import { isSupabaseConfigured } from '@/lib/supabase';

const MOCK_STATE_KEY = 'arcadex.localMock.state.v1';
const MOCK_ADMIN_SESSION_KEY = 'arcadex.localMock.adminSession';
const MOCK_PLAYER_SESSION_KEY = 'arcadex.localMock.playerSession';

export interface MockAdminAccount {
  id: string;
  email: string;
  password: string;
  displayName: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  status: 'active' | 'suspended' | 'revoked';
  lastLoginAt: string | null;
}

export interface MockPlayerSession {
  id: string;
  email: string;
  displayName: string;
}

interface MockUserRecord {
  id: string;
  username: string;
  displayName: string;
  email: string;
  status: 'active' | 'suspended' | 'deleted';
  role: string;
  totalPlays: number;
  totalPlaytimeSeconds: number;
  lastActiveAt: string | null;
  createdAt: string;
}

interface MockScoreRecord {
  id: string;
  game_id: string;
  user_id: string;
  score: number;
  is_flagged: boolean;
  flag_reason: string;
  created_at: string;
}

interface MockState {
  games: Game[];
  versions: GameVersion[];
  categories: Array<Category & { isEnabled?: boolean }>;
  users: MockUserRecord[];
  adConfig: AdConfiguration;
  gameAdOverrides: Record<string, boolean>;
  challenges: DailyChallenge[];
  sections: HomepageSection[];
  pages: SitePage[];
  settings: SiteSettings;
  scores: MockScoreRecord[];
  permissions: AdminPermission[];
  roles: AdminRole[];
  admins: MockAdminAccount[];
  logs: AuditLogEntry[];
}

export function isLocalAdminMockEnabled(): boolean {
  if (!import.meta.env.DEV || isSupabaseConfigured) return false;
  if (typeof window === 'undefined') return true;
  const { hostname } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

const ALL_PERMISSIONS: AdminPermission[] = [
  { id: 'perm-1', code: 'dashboard:read', name: 'View Dashboard', module: 'Dashboard', description: 'Access platform overview metrics' },
  { id: 'perm-2', code: 'games:read', name: 'Read Games', module: 'Games', description: 'View games, versions, and leaderboards' },
  { id: 'perm-3', code: 'games:write', name: 'Edit Games', module: 'Games', description: 'Create, edit, and upload game builds' },
  { id: 'perm-4', code: 'games:publish', name: 'Publish Games', module: 'Games', description: 'Publish, unpublish, and archive games' },
  { id: 'perm-5', code: 'categories:manage', name: 'Manage Categories', module: 'Categories', description: 'Create, edit, reorder, and delete categories' },
  { id: 'perm-6', code: 'users:read', name: 'View Users', module: 'Users', description: 'Inspect player profiles and history' },
  { id: 'perm-7', code: 'users:manage', name: 'Manage Users', module: 'Users', description: 'Suspend, reactivate, and delete player accounts' },
  { id: 'perm-8', code: 'ads:read', name: 'View Ads', module: 'Monetization', description: 'View ad configurations and telemetry' },
  { id: 'perm-9', code: 'ads:manage', name: 'Manage Ads', module: 'Monetization', description: 'Update AdManager config and exclusions' },
  { id: 'perm-10', code: 'analytics:read', name: 'View Analytics', module: 'Analytics', description: 'Inspect reports and export CSVs' },
  { id: 'perm-11', code: 'leaderboards:manage', name: 'Manage Leaderboards', module: 'Operations', description: 'Remove scores and reset boards' },
  { id: 'perm-12', code: 'challenges:manage', name: 'Manage Challenges', module: 'Operations', description: 'Create and schedule daily challenges' },
  { id: 'perm-13', code: 'cms:manage', name: 'Manage CMS', module: 'CMS', description: 'Edit homepage sections and static pages' },
  { id: 'perm-14', code: 'seo:manage', name: 'Manage SEO', module: 'SEO', description: 'Update global meta defaults and robots policy' },
  { id: 'perm-15', code: 'settings:manage', name: 'Manage Settings', module: 'Settings', description: 'Configure platform controls and appearance' },
  { id: 'perm-16', code: 'admins:manage', name: 'Manage Admins', module: 'Security', description: 'Manage administrator accounts and RBAC roles' },
  { id: 'perm-17', code: 'audit:read', name: 'View Audit Logs', module: 'Security', description: 'Read immutable security and activity ledger' },
];

function createInitialMockState(): MockState {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 86400000).toISOString();
  const tomorrow = new Date(Date.now() + 86400000).toISOString();

  const roles: AdminRole[] = [
    {
      id: 'role-super-admin',
      slug: 'super_admin',
      name: 'Super Admin',
      description: 'Full unrestricted control over platform, security, and RBAC.',
      isSystem: true,
      permissions: ALL_PERMISSIONS.map((p) => p.code),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'role-content-manager',
      slug: 'content_manager',
      name: 'Content Manager',
      description: 'Manage games, categories, CMS pages, and daily challenges.',
      isSystem: true,
      permissions: ['dashboard:read', 'games:read', 'games:write', 'games:publish', 'categories:manage', 'challenges:manage', 'cms:manage'],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'role-moderator',
      slug: 'moderator',
      name: 'Moderator',
      description: 'Moderate users, leaderboards, and inspect audit events.',
      isSystem: true,
      permissions: ['dashboard:read', 'games:read', 'users:read', 'users:manage', 'leaderboards:manage', 'audit:read'],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const games: Game[] = [
    {
      id: 'game-neon-drift',
      title: 'Neon Drift',
      slug: 'neon-drift',
      description: 'High-speed synthwave arcade racer with tight cornering and time-attack checkpoints.',
      shortDescription: 'Synthwave arcade racer built for instant browser play.',
      thumbnail: '/favicon.svg',
      coverImageUrl: '',
      screenshots: [],
      previewVideoUrl: '',
      categoryId: 'cat-racing',
      gameUrl: 'https://example.com/games/neon-drift/index.html',
      gameVersion: '1.0.0',
      entryFile: 'index.html',
      assetDirectory: 'games/neon-drift/1.0.0',
      minScreenWidth: 320,
      minScreenHeight: 240,
      orientation: 'landscape',
      supportedDevices: ['desktop', 'mobile', 'tablet'],
      instructions: 'Beat the lap timer without hitting energy barriers.',
      controls: 'Arrow keys or WASD to steer and boost.',
      developerName: 'Arcadex Studio',
      status: 'published',
      isFeatured: true,
      isTrending: true,
      isNew: true,
      ratingsEnabled: true,
      leaderboardEnabled: true,
      adsEnabled: true,
      allowFullscreen: true,
      guestPlayEnabled: true,
      seoTitle: 'Neon Drift - Play Free on Arcadex',
      metaDescription: 'Play Neon Drift online directly in your browser.',
      canonicalUrl: '',
      ogImageUrl: '',
      structuredData: {},
      playCount: 1420,
      favoriteCount: 215,
      tags: ['racing', 'synthwave', 'arcade'],
      publishedAt: yesterday,
      deletedAt: null,
      createdAt: yesterday,
      updatedAt: now,
    },
    {
      id: 'game-block-pulse',
      title: 'Block Pulse',
      slug: 'block-pulse',
      description: 'Rhythmic spatial puzzle game where cascading neon tiles lock on the beat.',
      shortDescription: 'Match cascading neon blocks before the grid overflows.',
      thumbnail: '/favicon.svg',
      coverImageUrl: '',
      screenshots: [],
      previewVideoUrl: '',
      categoryId: 'cat-puzzle',
      gameUrl: 'https://example.com/games/block-pulse/index.html',
      gameVersion: '0.9.0',
      entryFile: 'index.html',
      assetDirectory: 'games/block-pulse/0.9.0',
      minScreenWidth: 320,
      minScreenHeight: 240,
      orientation: 'responsive',
      supportedDevices: ['desktop', 'mobile', 'tablet'],
      instructions: 'Rotate and drop falling tiles to clear full rows.',
      controls: 'Left/Right to move, Up to rotate, Space to hard drop.',
      developerName: 'Arcadex Studio',
      status: 'draft',
      isFeatured: false,
      isTrending: false,
      isNew: true,
      ratingsEnabled: true,
      leaderboardEnabled: true,
      adsEnabled: true,
      allowFullscreen: true,
      guestPlayEnabled: true,
      seoTitle: 'Block Pulse',
      metaDescription: 'Spatial puzzle game.',
      canonicalUrl: '',
      ogImageUrl: '',
      structuredData: {},
      playCount: 64,
      favoriteCount: 12,
      tags: ['puzzle', 'logic'],
      publishedAt: null,
      deletedAt: null,
      createdAt: yesterday,
      updatedAt: now,
    },
  ];

  const versions: GameVersion[] = [
    {
      id: 'ver-neon-1',
      gameId: 'game-neon-drift',
      version: '1.0.0',
      r2Prefix: 'games/neon-drift/1.0.0',
      entryFile: 'index.html',
      fileCount: 14,
      totalBytes: 245760,
      checksumSha256: 'local-mock-sha256-neon-100',
      validationStatus: 'passed',
      validationNotes: 'Local mock validated bundle',
      isActive: true,
      createdBy: 'admin-local-1',
      createdAt: yesterday,
    },
  ];

  const users: MockUserRecord[] = [
    {
      id: 'user-1',
      username: 'nikhil_player',
      displayName: 'Nikhil Test Player',
      email: 'social.nikhilnegi@gmail.com',
      status: 'active',
      role: 'Player',
      totalPlays: 42,
      totalPlaytimeSeconds: 5400,
      lastActiveAt: now,
      createdAt: yesterday,
    },
    {
      id: 'user-2',
      username: 'arcade_fox',
      displayName: 'Arcade Fox',
      email: 'fox@example.com',
      status: 'active',
      role: 'Player',
      totalPlays: 18,
      totalPlaytimeSeconds: 2100,
      lastActiveAt: yesterday,
      createdAt: yesterday,
    },
  ];

  return {
    games,
    versions,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, isEnabled: true })),
    users,
    adConfig: {
      id: 'ad-global',
      scope: 'global',
      gameId: null,
      monetizationEnabled: false,
      providerName: 'Poki/CrazyGames Adapter (Local Mock)',
      providerStatus: 'not_connected',
      interstitialEnabled: true,
      rewardedEnabled: true,
      displayEnabled: false,
      interstitialFrequency: 3,
      cooldownSeconds: 90,
      rewardedPlacements: ['extra_life', 'double_coins'],
      eligibleRewardTypes: ['xp', 'continue'],
      fallbackBehavior: 'skip',
      excluded: false,
      updatedAt: now,
    },
    gameAdOverrides: {},
    challenges: [
      {
        id: 'chal-1',
        title: 'Drift Master Sprint',
        gameId: 'game-neon-drift',
        gameTitle: 'Neon Drift',
        slotKey: 'daily',
        instructions: 'Score 5,000 points in a single Neon Drift run.',
        difficulty: 'medium',
        rewardType: 'xp',
        rewardValue: 150,
        rewardLabel: '150 XP',
        startsAt: yesterday,
        endsAt: tomorrow,
        status: 'published',
        participationCount: 28,
        completionCount: 11,
        createdAt: yesterday,
        updatedAt: now,
      },
    ],
    sections: [
      {
        id: 'sec-hero',
        sectionKey: 'hero',
        title: 'Play Instant HTML5 Games',
        subtitle: 'Zero downloads. Jump straight into curated browser hits.',
        sectionType: 'hero',
        sortOrder: 1,
        isEnabled: true,
        config: {},
        updatedAt: now,
      },
      {
        id: 'sec-featured',
        sectionKey: 'featured',
        title: 'Featured Games',
        subtitle: 'Hand-picked arcade favorites',
        sectionType: 'featured',
        sortOrder: 2,
        isEnabled: true,
        config: {},
        updatedAt: now,
      },
      {
        id: 'sec-categories',
        sectionKey: 'categories',
        title: 'Browse by Genre',
        subtitle: '8 curated browser game categories',
        sectionType: 'categories',
        sortOrder: 3,
        isEnabled: true,
        config: {},
        updatedAt: now,
      },
    ],
    pages: [
      {
        id: 'page-about',
        slug: 'about',
        title: 'About Arcadex',
        contentHtml: '<h2>About Arcadex</h2><p>Fast HTML5 browser gaming portal.</p>',
        draftHtml: '<h2>About Arcadex</h2><p>Fast HTML5 browser gaming portal.</p>',
        seoTitle: 'About - Arcadex',
        metaDescription: 'Learn more about Arcadex.',
        status: 'published',
        updatedAt: now,
      },
      {
        id: 'page-privacy',
        slug: 'privacy-policy',
        title: 'Privacy Policy',
        contentHtml: '<h2>Privacy Policy</h2><p>Local test policy content.</p>',
        draftHtml: '<h2>Privacy Policy</h2><p>Local test policy content.</p>',
        seoTitle: 'Privacy Policy - Arcadex',
        metaDescription: 'Arcadex privacy policy.',
        status: 'published',
        updatedAt: now,
      },
    ],
    settings: {
      id: 'settings-global',
      general: {
        siteName: 'Arcadex',
        logoUrl: '/favicon.svg',
        faviconUrl: '/favicon.svg',
        description: 'Modern HTML5 browser gaming portal.',
        contactEmail: 'social.nikhilnegi@gmail.com',
        defaultLanguage: 'en',
        defaultTimezone: 'UTC',
      },
      platform: {
        maintenanceMode: false,
        guestPlayEnabled: true,
        registrationEnabled: true,
        ratingsEnabled: true,
        leaderboardsEnabled: true,
        fullscreenEnabled: true,
      },
      seo: {
        defaultTitle: 'Arcadex - Play Original HTML5 Browser Games',
        defaultDescription: 'Discover and play fast, colorful, zero-download HTML5 browser games.',
        defaultOgImage: '/favicon.svg',
        allowIndexing: true,
        robotsAllow: true,
      },
      appearance: {
        defaultTheme: 'dark',
        primaryColor: '#7856FF',
        accentColor: '#22D196',
        displayFont: 'Fredoka',
        bodyFont: 'Plus Jakarta Sans',
      },
      updatedAt: now,
    },
    scores: [
      {
        id: 'score-1',
        game_id: 'game-neon-drift',
        user_id: 'user-1',
        score: 9840,
        is_flagged: false,
        flag_reason: '',
        created_at: now,
      },
      {
        id: 'score-2',
        game_id: 'game-neon-drift',
        user_id: 'user-2',
        score: 7420,
        is_flagged: false,
        flag_reason: '',
        created_at: yesterday,
      },
    ],
    permissions: ALL_PERMISSIONS,
    roles,
    admins: [
      {
        id: 'admin-local-1',
        email: 'social.nikhilnegi@gmail.com',
        password: 'admin@123',
        displayName: 'Nikhil Negi',
        roleId: 'role-super-admin',
        roleSlug: 'super_admin',
        roleName: 'Super Admin',
        status: 'active',
        lastLoginAt: null,
      },
    ],
    logs: [
      {
        id: 'log-init-1',
        adminId: 'admin-local-1',
        adminEmail: 'social.nikhilnegi@gmail.com',
        action: 'dev.mock_initialized',
        resourceType: 'admin_auth',
        resourceId: 'admin-local-1',
        beforeData: null,
        afterData: { mode: 'local_mock' },
        ipHash: '127.0.0.1',
        userAgent: 'Local Dev',
        createdAt: now,
      },
    ],
  };
}

function loadState(): MockState {
  if (typeof window === 'undefined') return createInitialMockState();
  try {
    const raw = window.localStorage.getItem(MOCK_STATE_KEY);
    if (!raw) {
      const init = createInitialMockState();
      window.localStorage.setItem(MOCK_STATE_KEY, JSON.stringify(init));
      return init;
    }
    return JSON.parse(raw) as MockState;
  } catch {
    return createInitialMockState();
  }
}

function saveState(state: MockState): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(MOCK_STATE_KEY, JSON.stringify(state));
}

function pushAudit(
  state: MockState,
  action: string,
  resourceType: string,
  resourceId = '',
  afterData: Record<string, unknown> | null = null,
): void {
  const session = getMockAdminSession();
  state.logs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    adminId: session?.id ?? null,
    adminEmail: session?.email ?? 'system',
    action,
    resourceType,
    resourceId,
    beforeData: null,
    afterData,
    ipHash: '127.0.0.1',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Local',
    createdAt: new Date().toISOString(),
  });
}

export function getMockAdminSession(): { id: string; email: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MOCK_ADMIN_SESSION_KEY);
    return raw ? (JSON.parse(raw) as { id: string; email: string }) : null;
  } catch {
    return null;
  }
}

export function clearMockAdminSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(MOCK_ADMIN_SESSION_KEY);
}

export function signInMockAdmin(email: string, password: string): MockAdminAccount {
  const state = loadState();
  const normalized = email.trim().toLowerCase();
  const account = state.admins.find(
    (a) => a.email.toLowerCase() === normalized && a.password === password,
  );
  if (!account) {
    pushAudit(state, 'auth.login_failed', 'admin_auth', '', { email: normalized });
    saveState(state);
    throw new Error('Invalid email or password.');
  }
  if (account.status !== 'active') {
    throw new Error(`Administrator account is ${account.status}.`);
  }
  account.lastLoginAt = new Date().toISOString();
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      MOCK_ADMIN_SESSION_KEY,
      JSON.stringify({ id: account.id, email: account.email }),
    );
  }
  pushAudit(state, 'auth.login_success', 'admin_auth', account.id, { mode: 'local_mock' });
  saveState(state);
  return account;
}

export function getMockPlayerSession(): MockPlayerSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(MOCK_PLAYER_SESSION_KEY);
    return raw ? (JSON.parse(raw) as MockPlayerSession) : null;
  } catch {
    return null;
  }
}

export function signInMockPlayer(email: string, password: string): MockPlayerSession {
  const state = loadState();
  const normalized = email.trim().toLowerCase();
  const adminMatch = state.admins.find(
    (a) => a.email.toLowerCase() === normalized && a.password === password,
  );
  if (!adminMatch) {
    throw new Error('Invalid email or password.');
  }
  const session: MockPlayerSession = {
    id: adminMatch.id,
    email: adminMatch.email,
    displayName: adminMatch.displayName,
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(MOCK_PLAYER_SESSION_KEY, JSON.stringify(session));
  }
  return session;
}

export function signOutMockPlayer(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(MOCK_PLAYER_SESSION_KEY);
}

function buildActiveAdmin(state: MockState, account: MockAdminAccount) {
  const role = state.roles.find((r) => r.id === account.roleId);
  return {
    id: account.id,
    email: account.email,
    displayName: account.displayName,
    roleId: account.roleId,
    roleSlug: role?.slug ?? account.roleSlug,
    roleName: role?.name ?? account.roleName,
    permissions: (role?.permissions ?? []) as AdminPermissionCode[],
  };
}

function buildDashboardOverview(state: MockState, preset: string): DashboardOverview {
  const catMap = new Map(state.categories.map((c) => [c.id, c]));
  const published = state.games.filter((g) => g.status === 'published' && !g.deletedAt);
  const drafts = state.games.filter((g) => g.status === 'draft' && !g.deletedAt);
  const totalPlays = state.games.reduce((acc, g) => acc + g.playCount, 0);

  const days = preset === 'today' ? 1 : preset === '7d' ? 7 : preset === '90d' ? 90 : 14;
  const series = Array.from({ length: Math.min(days, 14) }, (_, idx) => {
    const d = new Date(Date.now() - (Math.min(days, 14) - 1 - idx) * 86400000);
    return {
      date: d.toISOString().slice(5, 10),
      visitors: 80 + ((idx * 17) % 60),
      returningVisitors: 30 + ((idx * 11) % 30),
      newVisitors: 50 + ((idx * 13) % 35),
      plays: 110 + ((idx * 23) % 85),
      revenueUsd: 0,
    };
  });

  return {
    range: {
      from: new Date(Date.now() - days * 86400000).toISOString(),
      to: new Date().toISOString(),
      preset,
    },
    kpis: {
      totalGames: state.games.filter((g) => !g.deletedAt).length,
      publishedGames: published.length,
      draftGames: drafts.length,
      totalUsers: state.users.filter((u) => u.status !== 'deleted').length,
      totalVisitors: series.reduce((s, r) => s + r.visitors, 0),
      totalPlays,
      todayPlays: series[series.length - 1]?.plays ?? 0,
      totalSessions: Math.max(totalPlays, 120),
      estimatedAdRevenueUsd: null,
      reportedAdRevenueUsd: null,
    },
    integrations: {
      supabaseConfigured: false,
      r2Bound: false,
      adProviderStatus: state.adConfig.providerStatus,
      adProviderName: state.adConfig.providerName,
    },
    series,
    topGames: [...state.games]
      .sort((a, b) => b.playCount - a.playCount)
      .map((g) => ({
        id: g.id,
        title: g.title,
        slug: g.slug,
        plays: g.playCount,
        categoryName: catMap.get(g.categoryId)?.name ?? 'Uncategorized',
      })),
    topCategories: state.categories.map((c) => {
      const catGames = state.games.filter((g) => g.categoryId === c.id && !g.deletedAt);
      return {
        id: c.id,
        name: c.name,
        slug: c.slug,
        plays: catGames.reduce((sum, g) => sum + g.playCount, 0),
        gameCount: catGames.length,
      };
    }),
    devices: [
      { name: 'Desktop', count: 62 },
      { name: 'Mobile', count: 31 },
      { name: 'Tablet', count: 7 },
    ],
    countries: [
      { code: 'IN', count: 48 },
      { code: 'US', count: 34 },
      { code: 'GB', count: 16 },
    ],
    recent: {
      publishedGames: published.slice(0, 5).map((g) => ({
        id: g.id,
        title: g.title,
        slug: g.slug,
        publishedAt: g.publishedAt,
      })),
      users: state.users.slice(0, 5).map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        createdAt: u.createdAt,
      })),
      adminActions: state.logs.slice(0, 5),
      uploads: state.versions.slice(0, 5).map((v) => ({
        id: v.id,
        gameId: v.gameId,
        version: v.version,
        validationStatus: v.validationStatus,
        createdAt: v.createdAt,
      })),
    },
  };
}

/**
 * Handles `/api/admin/*` requests in-browser during local development when Supabase is not configured.
 */
export async function mockAdminFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; isFormData?: boolean } = {},
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const url = new URL(path, 'http://localhost:8787');
  const pathname = url.pathname;
  const body = (options.body && !(options.body instanceof FormData) ? options.body : {}) as Record<string, any>;
  const state = loadState();
  const now = new Date().toISOString();

  // Auth routes
  if (pathname === '/api/admin/auth/login-check' && method === 'POST') {
    return { allowed: true, remaining: 8 } as T;
  }
  if (pathname === '/api/admin/auth/login-failed' && method === 'POST') {
    return { recorded: true } as T;
  }
  if (pathname === '/api/admin/auth/login-success' && method === 'POST') {
    return { recorded: true } as T;
  }
  if (pathname === '/api/admin/auth/logout' && method === 'POST') {
    pushAudit(state, body.revokeAll ? 'auth.logout_revoke_all' : 'auth.logout', 'admin_auth');
    clearMockAdminSession();
    saveState(state);
    return { ok: true } as T;
  }
  if (pathname === '/api/admin/auth/session' && method === 'GET') {
    const sess = getMockAdminSession();
    const account = sess ? state.admins.find((a) => a.id === sess.id && a.status === 'active') : null;
    if (!account) throw new Error('Administrator session required.');
    return { admin: buildActiveAdmin(state, account) } as T;
  }

  // Analytics
  if (pathname === '/api/admin/analytics/overview' && method === 'GET') {
    return buildDashboardOverview(state, url.searchParams.get('preset') ?? '30d') as T;
  }
  if (pathname === '/api/admin/analytics/games' && method === 'GET') {
    return {
      games: state.games
        .filter((g) => !g.deletedAt)
        .map((g) => ({
          id: g.id,
          title: g.title,
          slug: g.slug,
          status: g.status,
          totalPlays: g.playCount,
          periodSessions: Math.round(g.playCount * 0.4),
          uniquePlayers: Math.round(g.playCount * 0.25),
          avgDurationSeconds: 185,
          sessionsPerVisitor: 1.6,
          completionRate: 64,
          returnRate: 38,
          adImpressions: 0,
        })),
    } as T;
  }

  // Games
  if (pathname === '/api/admin/games' && method === 'GET') {
    const status = url.searchParams.get('status') ?? 'all';
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const categoryId = url.searchParams.get('categoryId') ?? '';
    const filtered = state.games.filter((g) => {
      if (g.deletedAt) return false;
      if (status !== 'all' && g.status !== status) return false;
      if (categoryId && g.categoryId !== categoryId) return false;
      if (search && !g.title.toLowerCase().includes(search) && !g.slug.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });
    return { games: filtered, total: filtered.length } as T;
  }
  if (pathname === '/api/admin/games' && method === 'POST') {
    const title = String(body.title ?? 'Untitled Game').trim();
    const game: Game = {
      id: `game-${Date.now()}`,
      title,
      slug: String(body.slug || slugify(title)),
      description: String(body.description ?? ''),
      shortDescription: String(body.shortDescription ?? ''),
      thumbnail: String(body.thumbnail ?? '/favicon.svg'),
      coverImageUrl: String(body.coverImageUrl ?? ''),
      screenshots: Array.isArray(body.screenshots) ? body.screenshots : [],
      previewVideoUrl: String(body.previewVideoUrl ?? ''),
      categoryId: String(body.categoryId || state.categories[0]?.id || 'cat-arcade'),
      gameUrl: String(body.gameUrl ?? ''),
      gameVersion: String(body.gameVersion ?? '1.0.0'),
      entryFile: String(body.entryFile ?? 'index.html'),
      assetDirectory: String(body.assetDirectory ?? ''),
      minScreenWidth: Number(body.minScreenWidth ?? 320),
      minScreenHeight: Number(body.minScreenHeight ?? 240),
      orientation: body.orientation ?? 'landscape',
      supportedDevices: body.supportedDevices ?? ['desktop', 'mobile', 'tablet'],
      instructions: String(body.instructions ?? ''),
      controls: String(body.controls ?? ''),
      developerName: String(body.developerName ?? ''),
      status: body.status ?? 'draft',
      isFeatured: Boolean(body.isFeatured),
      isTrending: Boolean(body.isTrending),
      isNew: body.isNew ?? true,
      ratingsEnabled: body.ratingsEnabled ?? true,
      leaderboardEnabled: body.leaderboardEnabled ?? true,
      adsEnabled: body.adsEnabled ?? true,
      allowFullscreen: body.allowFullscreen ?? true,
      guestPlayEnabled: body.guestPlayEnabled ?? true,
      seoTitle: String(body.seoTitle ?? ''),
      metaDescription: String(body.metaDescription ?? ''),
      canonicalUrl: String(body.canonicalUrl ?? ''),
      ogImageUrl: String(body.ogImageUrl ?? ''),
      structuredData: {},
      playCount: 0,
      favoriteCount: 0,
      tags: Array.isArray(body.tags) ? body.tags : [],
      publishedAt: body.status === 'published' ? now : null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    state.games.unshift(game);
    pushAudit(state, 'game.create', 'game', game.id, { title: game.title });
    saveState(state);
    return { game } as T;
  }

  const gameMatch = pathname.match(/^\/api\/admin\/games\/([^/]+)(?:\/(publish|duplicate|upload|rollback))?$/);
  if (gameMatch) {
    const [, gameId, subAction] = gameMatch;
    const game = state.games.find((g) => g.id === gameId);
    if (!game) throw new Error('Game not found.');

    if (!subAction && method === 'GET') {
      return { game, versions: state.versions.filter((v) => v.gameId === gameId) } as T;
    }
    if (!subAction && method === 'PATCH') {
      Object.assign(game, body, { updatedAt: now });
      pushAudit(state, 'game.update', 'game', game.id, { title: game.title });
      saveState(state);
      return { game } as T;
    }
    if (!subAction && method === 'DELETE') {
      game.deletedAt = now;
      pushAudit(state, 'game.delete', 'game', game.id, { title: game.title });
      saveState(state);
      return { deleted: true } as T;
    }
    if (subAction === 'publish' && method === 'POST') {
      game.status = body.status;
      if (body.status === 'published' && !game.publishedAt) game.publishedAt = now;
      game.updatedAt = now;
      pushAudit(state, 'game.publish', 'game', game.id, { status: game.status });
      saveState(state);
      return { game } as T;
    }
    if (subAction === 'duplicate' && method === 'POST') {
      const copy: Game = {
        ...game,
        id: `game-${Date.now()}`,
        title: `${game.title} (Copy)`,
        slug: `${game.slug}-copy-${Date.now().toString().slice(-4)}`,
        status: 'draft',
        publishedAt: null,
        playCount: 0,
        createdAt: now,
        updatedAt: now,
      };
      state.games.unshift(copy);
      pushAudit(state, 'game.duplicate', 'game', copy.id, { sourceId: game.id });
      saveState(state);
      return { game: copy } as T;
    }
    if (subAction === 'upload' && method === 'POST') {
      const fd = options.body instanceof FormData ? options.body : null;
      const version = String(fd?.get('version') ?? '1.0.1');
      const entryFile = String(fd?.get('entryFile') ?? 'index.html');
      state.versions.forEach((v) => {
        if (v.gameId === game.id) v.isActive = false;
      });
      const ver: GameVersion = {
        id: `ver-${Date.now()}`,
        gameId: game.id,
        version,
        r2Prefix: `games/${game.slug}/${version}`,
        entryFile,
        fileCount: 1,
        totalBytes: (fd?.get('package') as File | null)?.size ?? 1024,
        checksumSha256: `local-mock-${Date.now()}`,
        validationStatus: 'passed',
        validationNotes: String(fd?.get('notes') ?? 'Local mock upload'),
        isActive: true,
        createdBy: getMockAdminSession()?.id ?? null,
        createdAt: now,
      };
      state.versions.unshift(ver);
      game.gameVersion = version;
      game.entryFile = entryFile;
      game.gameUrl = `/play/${game.slug}/${version}/${entryFile}`;
      game.updatedAt = now;
      pushAudit(state, 'game.upload', 'game', game.id, { version });
      saveState(state);
      return { game, buildUrl: game.gameUrl } as T;
    }
    if (subAction === 'rollback' && method === 'POST') {
      const target = state.versions.find((v) => v.id === body.versionId && v.gameId === game.id);
      if (!target) throw new Error('Version not found.');
      state.versions.forEach((v) => {
        if (v.gameId === game.id) v.isActive = v.id === target.id;
      });
      game.gameVersion = target.version;
      game.updatedAt = now;
      pushAudit(state, 'game.rollback', 'game', game.id, { version: target.version });
      saveState(state);
      return { game } as T;
    }
  }

  if (pathname === '/api/admin/assets/upload' && method === 'POST') {
    return { publicUrl: '/favicon.svg' } as T;
  }

  // Categories
  if (pathname === '/api/admin/categories' && method === 'GET') {
    const categories = [...state.categories]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((c) => ({
        ...c,
        gameCount: state.games.filter((g) => g.categoryId === c.id && !g.deletedAt).length,
      }));
    return { categories } as T;
  }
  if (pathname === '/api/admin/categories' && method === 'POST') {
    const name = String(body.name ?? 'New Category').trim();
    const cat: Category & { isEnabled?: boolean } = {
      id: `cat-${Date.now()}`,
      name,
      slug: String(body.slug || slugify(name)),
      description: String(body.description ?? ''),
      icon: String(body.icon ?? 'Gamepad2'),
      iconUrl: String(body.iconUrl ?? ''),
      bannerUrl: String(body.bannerUrl ?? ''),
      color: String(body.color ?? '#7856FF'),
      accentBg: String(body.accentBg ?? 'rgba(120, 86, 255, 0.18)'),
      sortOrder: Number(body.sortOrder ?? state.categories.length + 1),
      isEnabled: body.isEnabled ?? true,
      seoTitle: String(body.seoTitle ?? ''),
      seoDescription: String(body.seoDescription ?? ''),
      canonicalUrl: String(body.canonicalUrl ?? ''),
      createdAt: now,
      updatedAt: now,
    };
    state.categories.push(cat);
    pushAudit(state, 'category.create', 'category', cat.id, { name: cat.name });
    saveState(state);
    return { category: cat } as T;
  }
  if (pathname === '/api/admin/categories/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as string[]) : [];
    orderedIds.forEach((id, idx) => {
      const cat = state.categories.find((c) => c.id === id);
      if (cat) cat.sortOrder = idx + 1;
    });
    saveState(state);
    return { ok: true } as T;
  }
  const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
  if (catMatch) {
    const catId = catMatch[1];
    if (method === 'PATCH') {
      const cat = state.categories.find((c) => c.id === catId);
      if (!cat) throw new Error('Category not found.');
      Object.assign(cat, body, { updatedAt: now });
      pushAudit(state, 'category.update', 'category', cat.id, { name: cat.name });
      saveState(state);
      return { category: cat } as T;
    }
    if (method === 'DELETE') {
      const reassignTo = url.searchParams.get('reassignTo');
      if (reassignTo) {
        state.games.forEach((g) => {
          if (g.categoryId === catId) g.categoryId = reassignTo;
        });
      }
      state.categories = state.categories.filter((c) => c.id !== catId);
      pushAudit(state, 'category.delete', 'category', catId);
      saveState(state);
      return { deleted: true } as T;
    }
  }

  // Users
  if (pathname === '/api/admin/users' && method === 'GET') {
    const status = url.searchParams.get('status') ?? 'all';
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const filtered = state.users.filter((u) => {
      if (u.status === 'deleted') return false;
      if (status !== 'all' && u.status !== status) return false;
      if (search && !u.username.toLowerCase().includes(search) && !u.displayName.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });
    return { users: filtered, total: filtered.length } as T;
  }
  const userStatusMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/status$/);
  if (userStatusMatch && method === 'PATCH') {
    const user = state.users.find((u) => u.id === userStatusMatch[1]);
    if (!user) throw new Error('User not found.');
    user.status = body.status;
    pushAudit(state, 'user.status', 'user', user.id, { status: user.status });
    saveState(state);
    return { ok: true } as T;
  }
  const userMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (userMatch) {
    const user = state.users.find((u) => u.id === userMatch[1]);
    if (!user) throw new Error('User not found.');
    if (method === 'GET') {
      return {
        profile: {
          id: user.id,
          username: user.username,
          display_name: user.displayName,
          email: user.email,
          total_plays: user.totalPlays,
          total_playtime_seconds: user.totalPlaytimeSeconds,
        },
        sessions: [
          {
            game_id: state.games[0]?.id ?? 'game-neon-drift',
            duration_seconds: 240,
            device_type: 'desktop',
            games: { title: state.games[0]?.title ?? 'Neon Drift' },
          },
        ],
        scores: state.scores
          .filter((s) => s.user_id === user.id)
          .map((s) => ({
            ...s,
            games: { title: state.games.find((g) => g.id === s.game_id)?.title ?? s.game_id },
          })),
      } as T;
    }
    if (method === 'DELETE') {
      user.status = 'deleted';
      pushAudit(state, 'user.delete', 'user', user.id);
      saveState(state);
      return { deleted: true } as T;
    }
  }

  // Ads
  if (pathname === '/api/admin/ads/config' && method === 'GET') {
    return {
      globalConfig: state.adConfig,
      gameOverrides: [],
      games: state.games
        .filter((g) => !g.deletedAt)
        .map((g) => ({
          id: g.id,
          title: g.title,
          slug: g.slug,
          adsEnabled: !(state.gameAdOverrides[g.id] ?? !g.adsEnabled),
        })),
    } as T;
  }
  if (pathname === '/api/admin/ads/config' && method === 'PATCH') {
    Object.assign(state.adConfig, body, { updatedAt: now });
    pushAudit(state, 'ads.config_update', 'ad_configuration', state.adConfig.id);
    saveState(state);
    return { globalConfig: state.adConfig } as T;
  }
  const adGameMatch = pathname.match(/^\/api\/admin\/ads\/games\/([^/]+)$/);
  if (adGameMatch && method === 'PATCH') {
    const gameId = adGameMatch[1];
    state.gameAdOverrides[gameId] = Boolean(body.excluded);
    const g = state.games.find((x) => x.id === gameId);
    if (g) g.adsEnabled = !Boolean(body.excluded);
    pushAudit(state, 'ads.game_override', 'ad_configuration', gameId, { excluded: Boolean(body.excluded) });
    saveState(state);
    return { ok: true } as T;
  }
  if (pathname === '/api/admin/ads/analytics' && method === 'GET') {
    return {
      providerStatus: state.adConfig.providerStatus,
      providerName: state.adConfig.providerName,
      summary: {
        requests: 0,
        impressions: 0,
        completions: 0,
        errors: 0,
        rewardGrants: 0,
        fillRate: 0,
        completionRate: 0,
        reportedRevenueUsd: null,
        estimatedRevenueUsd: null,
      },
    } as T;
  }

  // Leaderboards
  if (pathname === '/api/admin/leaderboards' && method === 'GET') {
    const gameIdFilter = url.searchParams.get('gameId') ?? '';
    const scores = state.scores
      .filter((s) => !gameIdFilter || s.game_id === gameIdFilter)
      .sort((a, b) => b.score - a.score)
      .map((s) => {
        const g = state.games.find((x) => x.id === s.game_id);
        const u = state.users.find((x) => x.id === s.user_id);
        return {
          ...s,
          games: g ? { title: g.title, slug: g.slug } : null,
          profiles: u ? { username: u.username, display_name: u.displayName } : null,
        };
      });
    return { scores } as T;
  }
  const scoreDelMatch = pathname.match(/^\/api\/admin\/leaderboards\/scores\/([^/]+)$/);
  if (scoreDelMatch && method === 'DELETE') {
    state.scores = state.scores.filter((s) => s.id !== scoreDelMatch[1]);
    pushAudit(state, 'leaderboard.delete_score', 'leaderboard', scoreDelMatch[1]);
    saveState(state);
    return { deleted: true } as T;
  }
  if (pathname === '/api/admin/leaderboards/reset' && method === 'POST') {
    state.scores = state.scores.filter((s) => s.game_id !== body.gameId);
    pushAudit(state, 'leaderboard.reset', 'leaderboard', String(body.gameId ?? ''));
    saveState(state);
    return { ok: true } as T;
  }

  // Challenges
  if (pathname === '/api/admin/challenges' && method === 'GET') {
    return {
      challenges: state.challenges.map((c) => ({
        ...c,
        gameTitle: state.games.find((g) => g.id === c.gameId)?.title ?? c.gameTitle,
      })),
    } as T;
  }
  if (pathname === '/api/admin/challenges' && method === 'POST') {
    const ch: DailyChallenge = {
      id: `chal-${Date.now()}`,
      title: String(body.title ?? 'Daily Challenge'),
      gameId: String(body.gameId ?? ''),
      gameTitle: state.games.find((g) => g.id === body.gameId)?.title,
      slotKey: String(body.slotKey ?? 'daily'),
      instructions: String(body.instructions ?? ''),
      difficulty: body.difficulty ?? 'medium',
      rewardType: String(body.rewardType ?? 'xp'),
      rewardValue: Number(body.rewardValue ?? 100),
      rewardLabel: String(body.rewardLabel ?? '100 XP'),
      startsAt: String(body.startsAt ?? now),
      endsAt: String(body.endsAt ?? now),
      status: body.status ?? 'draft',
      participationCount: 0,
      completionCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    state.challenges.unshift(ch);
    pushAudit(state, 'challenge.create', 'challenge', ch.id, { title: ch.title });
    saveState(state);
    return { challenge: ch } as T;
  }
  const chalMatch = pathname.match(/^\/api\/admin\/challenges\/([^/]+)$/);
  if (chalMatch) {
    if (method === 'PATCH') {
      const ch = state.challenges.find((c) => c.id === chalMatch[1]);
      if (!ch) throw new Error('Challenge not found.');
      Object.assign(ch, body, { updatedAt: now });
      pushAudit(state, 'challenge.update', 'challenge', ch.id);
      saveState(state);
      return { challenge: ch } as T;
    }
    if (method === 'DELETE') {
      state.challenges = state.challenges.filter((c) => c.id !== chalMatch[1]);
      pushAudit(state, 'challenge.delete', 'challenge', chalMatch[1]);
      saveState(state);
      return { deleted: true } as T;
    }
  }

  // CMS
  if (pathname === '/api/admin/cms/sections' && method === 'GET') {
    return { sections: [...state.sections].sort((a, b) => a.sortOrder - b.sortOrder) } as T;
  }
  if (pathname === '/api/admin/cms/sections/reorder' && method === 'POST') {
    const orderedIds = Array.isArray(body.orderedIds) ? (body.orderedIds as string[]) : [];
    orderedIds.forEach((id, idx) => {
      const sec = state.sections.find((s) => s.id === id);
      if (sec) sec.sortOrder = idx + 1;
    });
    saveState(state);
    return { ok: true } as T;
  }
  const secMatch = pathname.match(/^\/api\/admin\/cms\/sections\/([^/]+)$/);
  if (secMatch && method === 'PATCH') {
    const sec = state.sections.find((s) => s.id === secMatch[1]);
    if (!sec) throw new Error('Section not found.');
    Object.assign(sec, body, { updatedAt: now });
    pushAudit(state, 'cms.section_update', 'cms', sec.id);
    saveState(state);
    return { section: sec } as T;
  }
  if (pathname === '/api/admin/cms/pages' && method === 'GET') {
    return { pages: state.pages } as T;
  }
  const pageMatch = pathname.match(/^\/api\/admin\/cms\/pages\/([^/]+)$/);
  if (pageMatch && method === 'PATCH') {
    const pg = state.pages.find((p) => p.slug === pageMatch[1]);
    if (!pg) throw new Error('Page not found.');
    pg.title = String(body.title ?? pg.title);
    pg.draftHtml = String(body.draftHtml ?? pg.draftHtml);
    pg.seoTitle = String(body.seoTitle ?? pg.seoTitle);
    pg.metaDescription = String(body.metaDescription ?? pg.metaDescription);
    if (body.publish) {
      pg.contentHtml = pg.draftHtml;
      pg.status = 'published';
    }
    pg.updatedAt = now;
    pushAudit(state, 'cms.page_update', 'cms', pg.slug, { publish: Boolean(body.publish) });
    saveState(state);
    return { page: pg } as T;
  }

  // SEO & Settings
  if (pathname === '/api/admin/seo' && method === 'GET') {
    return {
      settings: { seo: state.settings.seo },
      sitemapStatus: {
        publishedGamesCount: state.games.filter((g) => g.status === 'published' && !g.deletedAt).length,
        dynamicEndpoint: '/sitemap.xml',
      },
    } as T;
  }
  if (pathname === '/api/admin/seo' && method === 'PATCH') {
    state.settings.seo = { ...state.settings.seo, ...(body.seo ?? {}) };
    state.settings.updatedAt = now;
    pushAudit(state, 'seo.update', 'site_settings', state.settings.id);
    saveState(state);
    return { settings: state.settings } as T;
  }
  if (pathname === '/api/admin/settings' && method === 'GET') {
    return {
      settings: state.settings,
      integrations: {
        supabaseConfigured: false,
        r2Bound: false,
        r2PublicUrlConfigured: false,
        adProviderName: state.adConfig.providerName,
        adProviderStatus: state.adConfig.providerStatus,
      },
    } as T;
  }
  if (pathname === '/api/admin/settings' && method === 'PATCH') {
    if (body.general) state.settings.general = { ...state.settings.general, ...body.general };
    if (body.platform) state.settings.platform = { ...state.settings.platform, ...body.platform };
    if (body.appearance) state.settings.appearance = { ...state.settings.appearance, ...body.appearance };
    state.settings.updatedAt = now;
    pushAudit(state, 'settings.update', 'site_settings', state.settings.id);
    saveState(state);
    return { settings: state.settings } as T;
  }

  // Admins & Roles
  if (pathname === '/api/admin/admins' && method === 'GET') {
    return {
      admins: state.admins.map(({ password: _pw, ...rest }) => rest),
    } as T;
  }
  if (pathname === '/api/admin/admins' && method === 'POST') {
    const role = state.roles.find((r) => r.id === body.roleId) ?? state.roles[0];
    const created: MockAdminAccount = {
      id: `admin-${Date.now()}`,
      email: String(body.email).trim().toLowerCase(),
      password: String(body.password || 'admin@123'),
      displayName: String(body.displayName || 'Admin'),
      roleId: role.id,
      roleSlug: role.slug,
      roleName: role.name,
      status: 'active',
      lastLoginAt: null,
    };
    state.admins.push(created);
    pushAudit(state, 'admin.create', 'admin_user', created.id, { email: created.email });
    saveState(state);
    const { password: _pw, ...safe } = created;
    return { admin: safe } as T;
  }
  const admMatch = pathname.match(/^\/api\/admin\/admins\/([^/]+)$/);
  if (admMatch && method === 'PATCH') {
    const adm = state.admins.find((a) => a.id === admMatch[1]);
    if (!adm) throw new Error('Administrator not found.');
    if (body.roleId) {
      const role = state.roles.find((r) => r.id === body.roleId);
      if (role) {
        adm.roleId = role.id;
        adm.roleSlug = role.slug;
        adm.roleName = role.name;
      }
    }
    if (body.status) adm.status = body.status;
    pushAudit(state, 'admin.update', 'admin_user', adm.id, body);
    saveState(state);
    const { password: _pw, ...safe } = adm;
    return { admin: safe } as T;
  }
  if (pathname === '/api/admin/roles' && method === 'GET') {
    return { roles: state.roles, permissions: state.permissions } as T;
  }
  const roleMatch = pathname.match(/^\/api\/admin\/roles\/([^/]+)$/);
  if (roleMatch && method === 'PATCH') {
    const role = state.roles.find((r) => r.id === roleMatch[1]);
    if (!role) throw new Error('Role not found.');
    if (Array.isArray(body.permissionCodes)) {
      role.permissions = body.permissionCodes as AdminPermissionCode[];
      role.updatedAt = now;
    }
    pushAudit(state, 'role.update', 'admin_user', role.id);
    saveState(state);
    return { role } as T;
  }

  // Audit logs
  if (pathname === '/api/admin/audit-logs' && method === 'GET') {
    const action = (url.searchParams.get('action') ?? '').toLowerCase();
    const resourceType = url.searchParams.get('resourceType') ?? '';
    const filtered = state.logs.filter((l) => {
      if (action && !l.action.toLowerCase().includes(action)) return false;
      if (resourceType && l.resourceType !== resourceType) return false;
      return true;
    });
    return { logs: filtered, total: filtered.length } as T;
  }

  throw new Error(`Unsupported mock admin endpoint: ${method} ${pathname}`);
}

export function mockAdminDownloadCsv(filename: string): void {
  const state = loadState();
  const header = 'id,title,slug,status,playCount';
  const rows = state.games.map(
    (g) => `${g.id},"${g.title.replace(/"/g, '""')}",${g.slug},${g.status},${g.playCount}`,
  );
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

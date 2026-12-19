import type { Game } from '@arcadex/types';

/**
 * Single source of truth for Arcadex games.
 * Intentionally empty until you add your own HTML5 games manually.
 *
 * Valid categoryId values (from defaultCategories.ts):
 *   'cat-puzzle' | 'cat-arcade' | 'cat-racing' | 'cat-adventure'
 *   'cat-memory' | 'cat-strategy' | 'cat-sports' | 'cat-casual'
 *
 * Example entry:
 * {
 *   id: 'game-my-game',
 *   title: 'My Game',
 *   slug: 'my-game',
 *   shortDescription: 'One-line pitch shown on game cards.',
 *   description: 'Full description displayed on /games/my-game.',
 *   thumbnail: '/images/my-game.webp',
 *   categoryId: 'cat-arcade',
 *   gameUrl: 'https://games.yourdomain.com/my-game/index.html',
 *   gameVersion: '1.0.0',
 *   orientation: 'landscape',
 *   supportedDevices: ['desktop', 'tablet', 'mobile'],
 *   instructions: 'Objective and tips.',
 *   controls: 'Arrow keys / WASD to move, Space to jump.',
 *   tags: ['arcade', 'classic'],
 *   status: 'published',
 *   isFeatured: true,
 *   isTrending: false,
 *   playCount: 0,
 *   favoriteCount: 0,
 *   publishedAt: '2026-12-20T00:00:00.000Z',
 *   createdAt: '2026-12-20T00:00:00.000Z',
 *   updatedAt: '2026-12-20T00:00:00.000Z',
 * }
 */
export const DEFAULT_GAMES: Game[] = [];

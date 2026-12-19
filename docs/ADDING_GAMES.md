# How to Add Games Manually

Arcadex uses a single file for game definitions so you never have to modify page components when launching a new game.

## 1. Host the HTML5 Game Build

1. Export your game as static web assets (`index.html`, JS, CSS, audio, sprites).
2. Upload the build folder to **Cloudflare R2** (recommended) or any HTTPS origin, preferably on a separate CDN domain such as `https://games.arcadex.example.com/<slug>/index.html` to preserve strict origin isolation.
3. Verify the game works cleanly inside a sandboxed iframe.

## 2. Optional: Speak the Arcadex Game SDK

The portal mounts games inside a sandboxed `<iframe>` (`allow-scripts allow-pointer-lock allow-orientation-lock allow-forms`). Games can optionally post validated messages using `@arcadex/game-sdk`:

```js
// Notify host portal that the game loaded
window.parent.postMessage({ channel: 'arcadex.game.v1', type: 'GAME_READY', version: '1.0.0' }, '*');

// Submit a score when a run finishes
window.parent.postMessage({ channel: 'arcadex.game.v1', type: 'GAME_OVER', score: 1240 }, '*');
```

The player component (`apps/web/src/components/GamePlayer.tsx`) validates `event.origin` and message shape before acting.

## 3. Register the Game in `defaultGames.ts`

Open `packages/utilities/src/defaultGames.ts` and add an entry to `DEFAULT_GAMES`:

```ts
export const DEFAULT_GAMES: Game[] = [
  {
    id: 'game-orb-hop',
    title: 'Orb Hop',
    slug: 'orb-hop',
    shortDescription: 'Bounce across floating tiles and beat the clock.',
    description: 'Full description shown on /games/orb-hop.',
    thumbnail: '/images/orb-hop.webp',
    categoryId: 'cat-arcade',
    gameUrl: 'https://games.yourdomain.com/orb-hop/index.html',
    gameVersion: '1.0.0',
    orientation: 'landscape',
    supportedDevices: ['desktop', 'tablet', 'mobile'],
    instructions: 'Land on every glowing pad to earn bonus multipliers.',
    controls: 'Arrow keys / WASD or tap left/right on mobile.',
    tags: ['arcade', 'reflex'],
    status: 'published',
    isFeatured: true,
    isTrending: true,
    playCount: 0,
    favoriteCount: 0,
    publishedAt: '2026-12-20T00:00:00.000Z',
    createdAt: '2026-12-20T00:00:00.000Z',
    updatedAt: '2026-12-20T00:00:00.000Z',
  },
];
```

Valid `categoryId` values: `cat-puzzle`, `cat-arcade`, `cat-racing`, `cat-adventure`, `cat-memory`, `cat-strategy`, `cat-sports`, `cat-casual`.

## 4. Automatic Propagation

Saving `defaultGames.ts` automatically populates:
- **Homepage** (New Games, plus Featured / Trending if flagged)
- **All Games** (`/games`)
- **Its Category Page** (`/category/[slug]`)
- **New Games** (`/new-games`)
- **Popular Games** (`/popular-games`)
- **Dedicated Game Detail Page** (`/games/[slug]`)
- **Sitemap** (`/sitemap.xml` on rebuild)

Run `npm run build` before deploying so every game gets pre-rendered static HTML for SEO.

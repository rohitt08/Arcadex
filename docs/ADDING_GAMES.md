# How to Add and Publish HTML5 Games

Arcadex is designed so you never have to modify website pages or components to launch a new game.

## 1. Host the HTML5 Game Build

1. Export your game as static web assets (`index.html`, JS, CSS, audio, sprites).
2. Upload the build folder to **Cloudflare R2** (recommended) or any HTTPS origin, preferably on a separate CDN domain such as `https://games.arcadex.example.com/<slug>/index.html` to preserve strict origin isolation.
3. Verify the game does not rely on `eval` inside the parent page and works cleanly inside an iframe.

## 2. Optional: Speak the Arcadex Game SDK

The portal mounts games inside a sandboxed `<iframe>` (`allow-scripts allow-pointer-lock allow-orientation-lock allow-forms`). Games can optionally post validated messages using `@arcadex/game-sdk`:

```js
// Notify host portal that the game loaded
window.parent.postMessage({ channel: 'arcadex.game.v1', type: 'GAME_READY', version: '1.0.0' }, '*');

// Submit a score when a run finishes
window.parent.postMessage({ channel: 'arcadex.game.v1', type: 'GAME_OVER', score: 1240 }, '*');
```

The player component (`apps/web/src/components/GamePlayer.tsx`) validates `event.origin` and message shape before acting.

## 3. Publish via Admin Studio (`/admin`)

1. Open `/admin` and sign in (or enter Local Preview Mode before Supabase is wired).
2. Go to **Games → Add Game**.
3. Fill in:
   - **Title & URL Slug** (slug must be unique, lowercase, hyphenated)
   - **Category** (Puzzle, Arcade, Racing, Adventure, Memory, Strategy, Sports, or Casual)
   - **Short & Full Description**
   - **Game Build URL** (must start with `https://`, `http://`, or `/`)
   - **Thumbnail** (URL from R2 CDN or local preview image upload)
   - **Instructions & Controls**
   - **Orientation** (`landscape`, `portrait`, or `responsive`)
   - **Supported Devices** (`desktop`, `tablet`, `mobile`)
   - **Flags** (`Featured`, `Trending`)
4. Set **Status** to `published` and save.

## 4. Automatic Propagation

Once published, the game immediately populates:
- **Homepage** (New Games, plus Featured / Trending if flagged)
- **All Games** (`/games`)
- **Its Category Page** (`/category/[slug]`)
- **New Games** (`/new-games`)
- **Popular Games** (`/popular-games`)
- **Dedicated Game Detail Page** (`/games/[slug]`)

In local preview mode, unknown `/games/<slug>` URLs resolve cleanly through the dev middleware (`astro.config.mjs`) and Cloudflare Pages fallback (`apps/web/public/_redirects`). When backed by Supabase at build time, `getStaticPaths()` can pre-render every published game into static SEO HTML.

import { z } from 'zod';
import { isValidGameUrl } from '@arcadex/game-sdk';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody, sha256Hex } from '../lib/http';
import { authenticateAdmin, writeAuditLog } from '../lib/security';
import { supabaseRest } from '../lib/supabaseAdmin';
import { validateAndExtractGameZip } from '../lib/zipValidator';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const gameWriteSchema = z.object({
  title: z.string().trim().min(2).max(80),
  slug: z.string().trim().regex(SLUG_REGEX, 'Slug must be lowercase alphanumeric with hyphens'),
  shortDescription: z.string().trim().max(220).default(''),
  description: z.string().trim().max(8000).default(''),
  instructions: z.string().trim().max(4000).default(''),
  controls: z.string().trim().max(2000).default(''),
  categoryId: z.string().uuid(),
  tags: z.array(z.string().trim().min(1).max(32)).max(20).default([]),
  developerName: z.string().trim().max(80).default(''),
  thumbnail: z.string().trim().max(1000).default(''),
  coverImageUrl: z.string().trim().max(1000).default(''),
  screenshots: z.array(z.string().trim().max(1000)).max(10).default([]),
  previewVideoUrl: z.string().trim().max(1000).default(''),
  gameUrl: z.string().trim().max(1000).default(''),
  gameVersion: z.string().trim().min(1).max(32).default('1.0.0'),
  entryFile: z.string().trim().min(1).max(160).default('index.html'),
  assetDirectory: z.string().trim().max(240).default(''),
  orientation: z.enum(['landscape', 'portrait', 'responsive']).default('landscape'),
  supportedDevices: z.array(z.enum(['desktop', 'mobile', 'tablet'])).min(1).default(['desktop', 'mobile', 'tablet']),
  minScreenWidth: z.number().int().min(0).max(4096).default(320),
  minScreenHeight: z.number().int().min(0).max(4096).default(240),
  status: z
    .enum(['draft', 'uploading', 'processing', 'testing', 'published', 'unpublished', 'archived', 'failed'])
    .default('draft'),
  isFeatured: z.boolean().default(false),
  isTrending: z.boolean().default(false),
  isNew: z.boolean().default(false),
  ratingsEnabled: z.boolean().default(true),
  leaderboardEnabled: z.boolean().default(true),
  adsEnabled: z.boolean().default(true),
  allowFullscreen: z.boolean().default(true),
  guestPlayEnabled: z.boolean().default(true),
  seoTitle: z.string().trim().max(120).default(''),
  metaDescription: z.string().trim().max(320).default(''),
  canonicalUrl: z.string().trim().max(1000).default(''),
  ogImageUrl: z.string().trim().max(1000).default(''),
  structuredData: z.record(z.unknown()).default({}),
});

const gamePatchSchema = gameWriteSchema.partial();

interface DbGameRow {
  id: string;
  title: string;
  slug: string;
  description: string;
  short_description: string;
  thumbnail_url: string;
  cover_image_url: string;
  screenshots: string[];
  preview_video_url: string;
  category_id: string;
  game_url: string;
  game_version: string;
  entry_file: string;
  asset_directory: string;
  min_screen_width: number;
  min_screen_height: number;
  orientation: 'landscape' | 'portrait' | 'responsive';
  supported_devices: Array<'desktop' | 'mobile' | 'tablet'>;
  instructions: string;
  controls: string;
  developer_name: string;
  tags: string[];
  status: string;
  is_featured: boolean;
  is_trending: boolean;
  is_new: boolean;
  ratings_enabled: boolean;
  leaderboard_enabled: boolean;
  ads_enabled: boolean;
  allow_fullscreen: boolean;
  guest_play_enabled: boolean;
  seo_title: string;
  meta_description: string;
  canonical_url: string;
  og_image_url: string;
  structured_data: Record<string, unknown>;
  play_count: number;
  favorite_count: number;
  published_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export function mapDbGameToDto(row: DbGameRow) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    shortDescription: row.short_description,
    thumbnail: row.thumbnail_url,
    coverImageUrl: row.cover_image_url,
    screenshots: row.screenshots ?? [],
    previewVideoUrl: row.preview_video_url,
    categoryId: row.category_id,
    gameUrl: row.game_url,
    gameVersion: row.game_version,
    entryFile: row.entry_file,
    assetDirectory: row.asset_directory,
    minScreenWidth: row.min_screen_width,
    minScreenHeight: row.min_screen_height,
    orientation: row.orientation,
    supportedDevices: row.supported_devices ?? ['desktop', 'mobile', 'tablet'],
    instructions: row.instructions,
    controls: row.controls,
    developerName: row.developer_name,
    tags: row.tags ?? [],
    status: row.status,
    isFeatured: row.is_featured,
    isTrending: row.is_trending,
    isNew: row.is_new,
    ratingsEnabled: row.ratings_enabled,
    leaderboardEnabled: row.leaderboard_enabled,
    adsEnabled: row.ads_enabled,
    allowFullscreen: row.allow_fullscreen,
    guestPlayEnabled: row.guest_play_enabled,
    seoTitle: row.seo_title,
    metaDescription: row.meta_description,
    canonicalUrl: row.canonical_url,
    ogImageUrl: row.og_image_url,
    structuredData: row.structured_data ?? {},
    playCount: Number(row.play_count ?? 0),
    favoriteCount: Number(row.favorite_count ?? 0),
    publishedAt: row.published_at,
    deletedAt: row.deleted_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildGameDbPayload(data: z.infer<typeof gamePatchSchema>) {
  const payload: Record<string, unknown> = {};
  if (data.title !== undefined) payload.title = data.title;
  if (data.slug !== undefined) payload.slug = data.slug;
  if (data.shortDescription !== undefined) payload.short_description = data.shortDescription;
  if (data.description !== undefined) payload.description = data.description;
  if (data.instructions !== undefined) payload.instructions = data.instructions;
  if (data.controls !== undefined) payload.controls = data.controls;
  if (data.categoryId !== undefined) payload.category_id = data.categoryId;
  if (data.tags !== undefined) payload.tags = data.tags;
  if (data.developerName !== undefined) payload.developer_name = data.developerName;
  if (data.thumbnail !== undefined) payload.thumbnail_url = data.thumbnail;
  if (data.coverImageUrl !== undefined) payload.cover_image_url = data.coverImageUrl;
  if (data.screenshots !== undefined) payload.screenshots = data.screenshots;
  if (data.previewVideoUrl !== undefined) payload.preview_video_url = data.previewVideoUrl;
  if (data.gameUrl !== undefined) payload.game_url = data.gameUrl;
  if (data.gameVersion !== undefined) payload.game_version = data.gameVersion;
  if (data.entryFile !== undefined) payload.entry_file = data.entryFile;
  if (data.assetDirectory !== undefined) payload.asset_directory = data.assetDirectory;
  if (data.orientation !== undefined) payload.orientation = data.orientation;
  if (data.supportedDevices !== undefined) payload.supported_devices = data.supportedDevices;
  if (data.minScreenWidth !== undefined) payload.min_screen_width = data.minScreenWidth;
  if (data.minScreenHeight !== undefined) payload.min_screen_height = data.minScreenHeight;
  if (data.status !== undefined) payload.status = data.status;
  if (data.isFeatured !== undefined) payload.is_featured = data.isFeatured;
  if (data.isTrending !== undefined) payload.is_trending = data.isTrending;
  if (data.isNew !== undefined) payload.is_new = data.isNew;
  if (data.ratingsEnabled !== undefined) payload.ratings_enabled = data.ratingsEnabled;
  if (data.leaderboardEnabled !== undefined) payload.leaderboard_enabled = data.leaderboardEnabled;
  if (data.adsEnabled !== undefined) payload.ads_enabled = data.adsEnabled;
  if (data.allowFullscreen !== undefined) payload.allow_fullscreen = data.allowFullscreen;
  if (data.guestPlayEnabled !== undefined) payload.guest_play_enabled = data.guestPlayEnabled;
  if (data.seoTitle !== undefined) payload.seo_title = data.seoTitle;
  if (data.metaDescription !== undefined) payload.meta_description = data.metaDescription;
  if (data.canonicalUrl !== undefined) payload.canonical_url = data.canonicalUrl;
  if (data.ogImageUrl !== undefined) payload.og_image_url = data.ogImageUrl;
  if (data.structuredData !== undefined) payload.structured_data = data.structuredData;
  return payload;
}

function buildBuildUrl(request: Request, env: Env, prefix: string, entryFile: string): string {
  const cleanPrefix = prefix.replace(/^\/+|\/+$/g, '');
  const cleanEntry = entryFile.replace(/^\/+/, '');
  if (env.PUBLIC_R2_ASSETS_URL) {
    return `${env.PUBLIC_R2_ASSETS_URL.replace(/\/+$/, '')}/${cleanPrefix}/${cleanEntry}`;
  }
  const apiOrigin = new URL(request.url).origin;
  return `${apiOrigin}/play/${cleanPrefix}/${cleanEntry}`;
}

function getUploadedFile(form: FormData, field: string): File | null {
  const entry = form.get(field) as unknown;
  if (!entry || typeof entry === 'string') return null;
  if (typeof (entry as File).arrayBuffer !== 'function') return null;
  return entry as File;
}

export async function handleGameRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  // Upload generic image/media asset (thumbnails, covers, screenshots, category icons/banners, site logos)
  if (pathname === '/api/admin/assets/upload' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:write');
    if (!auth.ok) return auth.response;

    if (!env.GAME_ASSETS) {
      return errorResponse(
        'Cloudflare R2 bucket (GAME_ASSETS) is not bound. Configure r2_buckets in wrangler.jsonc.',
        503,
        cors,
        'R2_NOT_BOUND',
      );
    }

    const form = await request.formData();
    const file = getUploadedFile(form, 'file');
    const assetType = String(form.get('assetType') ?? 'thumbnail');
    const gameId = form.get('gameId') ? String(form.get('gameId')) : null;

    if (!file) {
      return errorResponse('Missing file field in multipart upload.', 400, cors, 'MISSING_FILE');
    }

    const allowedImageTypes = new Set([
      'image/png',
      'image/jpeg',
      'image/webp',
      'image/gif',
      'image/svg+xml',
      'video/mp4',
      'video/webm',
    ]);
    if (!allowedImageTypes.has(file.type)) {
      return errorResponse(`Unsupported media MIME type: ${file.type}`, 400, cors, 'UNSUPPORTED_MEDIA');
    }
    if (file.size > 15 * 1024 * 1024) {
      return errorResponse('Asset file size exceeds 15 MB limit.', 400, cors, 'FILE_TOO_LARGE');
    }

    const ext = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
    const bytes = new Uint8Array(await file.arrayBuffer());
    const hash = (await sha256Hex(bytes)).slice(0, 16);
    const key = `media/${assetType}/${Date.now()}-${hash}.${ext}`;

    await env.GAME_ASSETS.put(key, bytes, {
      httpMetadata: { contentType: file.type },
    });

    const publicUrl = env.PUBLIC_R2_ASSETS_URL
      ? `${env.PUBLIC_R2_ASSETS_URL.replace(/\/+$/, '')}/${key}`
      : `${new URL(request.url).origin}/play/${key}`;

    await supabaseRest(env, 'game_assets', {
      method: 'POST',
      body: {
        game_id: gameId,
        asset_type: assetType,
        r2_key: key,
        public_url: publicUrl,
        mime_type: file.type,
        size_bytes: file.size,
        created_by: auth.ctx.adminId,
      },
    });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'asset.upload',
      resourceType: 'game_asset',
      resourceId: key,
      afterData: { assetType, sizeBytes: file.size, publicUrl },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ key, publicUrl, mimeType: file.type, sizeBytes: file.size }, 201, cors);
  }

  // List games (with search, category, status, pagination)
  if (pathname === '/api/admin/games' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:read');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const search = (url.searchParams.get('search') ?? '').trim();
    const status = (url.searchParams.get('status') ?? 'all').trim();
    const categoryId = (url.searchParams.get('categoryId') ?? '').trim();
    const includeDeleted = url.searchParams.get('includeDeleted') === 'true';
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? 25) || 25));
    const offset = (page - 1) * limit;

    const filters: string[] = ['select=*', `order=updated_at.desc`, `limit=${limit}`, `offset=${offset}`];
    if (!includeDeleted) filters.push('deleted_at=is.null');
    if (status && status !== 'all') filters.push(`status=eq.${encodeURIComponent(status)}`);
    if (categoryId) filters.push(`category_id=eq.${encodeURIComponent(categoryId)}`);
    if (search) {
      const safe = search.replace(/[*(),]/g, '');
      filters.push(`or=(title.ilike.*${encodeURIComponent(safe)}*,slug.ilike.*${encodeURIComponent(safe)}*)`);
    }

    const { data: rows, count } = await supabaseRest<DbGameRow[]>(env, `games?${filters.join('&')}`, {
      prefer: 'count=exact',
    });

    return jsonResponse(
      {
        games: rows.map(mapDbGameToDto),
        total: count ?? rows.length,
        page,
        limit,
      },
      200,
      cors,
    );
  }

  // Create game
  if (pathname === '/api/admin/games' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:write');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request);
    const parsed = gameWriteSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid game payload.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    if (parsed.data.gameUrl && !isValidGameUrl(parsed.data.gameUrl)) {
      return errorResponse('Invalid or unsafe game URL.', 400, cors, 'INVALID_GAME_URL');
    }

    if (parsed.data.status === 'published' && !auth.ctx.permissions.has('games:publish')) {
      return errorResponse('You do not have permission to publish games directly.', 403, cors, 'FORBIDDEN');
    }

    const payload = buildGameDbPayload(parsed.data);
    payload.created_by = auth.ctx.adminId;
    if (parsed.data.status === 'published') {
      payload.published_at = new Date().toISOString();
    }

    const { data: created } = await supabaseRest<DbGameRow[]>(env, 'games', {
      method: 'POST',
      prefer: 'return=representation',
      body: payload,
    });

    const game = mapDbGameToDto(created[0]);
    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'game.create',
      resourceType: 'game',
      resourceId: game.id,
      afterData: { title: game.title, slug: game.slug, status: game.status },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ game }, 201, cors);
  }

  // Match /api/admin/games/:id(/action)
  const gameMatch = pathname.match(/^\/api\/admin\/games\/([^/]+)(?:\/([^/]+))?$/);
  if (!gameMatch) return null;

  const gameId = decodeURIComponent(gameMatch[1]);
  const action = gameMatch[2] ?? '';

  // GET /api/admin/games/:id
  if (!action && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:read');
    if (!auth.ok) return auth.response;

    const [{ data: rows }, { data: versions }, { data: assets }] = await Promise.all([
      supabaseRest<DbGameRow[]>(env, `games?id=eq.${encodeURIComponent(gameId)}&select=*`),
      supabaseRest<unknown[]>(env, `game_versions?game_id=eq.${encodeURIComponent(gameId)}&order=created_at.desc`),
      supabaseRest<unknown[]>(env, `game_assets?game_id=eq.${encodeURIComponent(gameId)}&order=created_at.desc`),
    ]);

    if (!rows[0]) return errorResponse('Game not found.', 404, cors, 'NOT_FOUND');

    return jsonResponse({ game: mapDbGameToDto(rows[0]), versions, assets }, 200, cors);
  }

  // PATCH /api/admin/games/:id
  if (!action && request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:write');
    if (!auth.ok) return auth.response;

    const { data: existingRows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}&select=*`,
    );
    const existing = existingRows[0];
    if (!existing) return errorResponse('Game not found.', 404, cors, 'NOT_FOUND');

    const body = await parseJsonBody(request);
    const parsed = gamePatchSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid update payload.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    if (parsed.data.gameUrl && !isValidGameUrl(parsed.data.gameUrl)) {
      return errorResponse('Invalid or unsafe game URL.', 400, cors, 'INVALID_GAME_URL');
    }

    if (
      parsed.data.status &&
      parsed.data.status !== existing.status &&
      ['published', 'unpublished', 'archived'].includes(parsed.data.status) &&
      !auth.ctx.permissions.has('games:publish')
    ) {
      return errorResponse('Missing games:publish permission for status transition.', 403, cors, 'FORBIDDEN');
    }

    const payload = buildGameDbPayload(parsed.data);
    if (parsed.data.status === 'published' && !existing.published_at) {
      payload.published_at = new Date().toISOString();
    }

    const { data: updated } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}`,
      { method: 'PATCH', prefer: 'return=representation', body: payload },
    );

    const game = mapDbGameToDto(updated[0]);
    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'game.update',
      resourceType: 'game',
      resourceId: gameId,
      beforeData: { status: existing.status, title: existing.title, is_featured: existing.is_featured },
      afterData: { status: game.status, title: game.title, is_featured: game.isFeatured },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ game }, 200, cors);
  }

  // DELETE /api/admin/games/:id (soft-delete by default; ?hard=true permanently deletes)
  if (!action && request.method === 'DELETE') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:publish');
    if (!auth.ok) return auth.response;

    const { data: existingRows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}&select=*`,
    );
    const existing = existingRows[0];
    if (!existing) return errorResponse('Game not found.', 404, cors, 'NOT_FOUND');

    const hard = new URL(request.url).searchParams.get('hard') === 'true';
    if (hard) {
      await supabaseRest(env, `games?id=eq.${encodeURIComponent(gameId)}`, { method: 'DELETE' });
    } else {
      await supabaseRest(env, `games?id=eq.${encodeURIComponent(gameId)}`, {
        method: 'PATCH',
        body: { status: 'archived', deleted_at: new Date().toISOString() },
      });
    }

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: hard ? 'game.hard_delete' : 'game.soft_delete',
      resourceType: 'game',
      resourceId: gameId,
      beforeData: { title: existing.title, slug: existing.slug, status: existing.status },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ deleted: true, hard }, 200, cors);
  }

  // POST /api/admin/games/:id/duplicate
  if (action === 'duplicate' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:write');
    if (!auth.ok) return auth.response;

    const { data: rows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}&select=*`,
    );
    const src = rows[0];
    if (!src) return errorResponse('Game not found.', 404, cors, 'NOT_FOUND');

    const suffix = Math.random().toString(36).slice(2, 6);
    const { data: created } = await supabaseRest<DbGameRow[]>(env, 'games', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        title: `${src.title} (Copy)`.slice(0, 80),
        slug: `${src.slug}-copy-${suffix}`.slice(0, 80),
        description: src.description,
        short_description: src.short_description,
        thumbnail_url: src.thumbnail_url,
        cover_image_url: src.cover_image_url,
        screenshots: src.screenshots,
        category_id: src.category_id,
        game_url: '',
        game_version: src.game_version,
        entry_file: src.entry_file,
        orientation: src.orientation,
        supported_devices: src.supported_devices,
        instructions: src.instructions,
        controls: src.controls,
        developer_name: src.developer_name,
        tags: src.tags,
        status: 'draft',
        is_featured: false,
        is_trending: false,
        is_new: false,
        ratings_enabled: src.ratings_enabled,
        leaderboard_enabled: src.leaderboard_enabled,
        ads_enabled: src.ads_enabled,
        allow_fullscreen: src.allow_fullscreen,
        guest_play_enabled: src.guest_play_enabled,
        seo_title: src.seo_title,
        meta_description: src.meta_description,
        created_by: auth.ctx.adminId,
      },
    });

    const game = mapDbGameToDto(created[0]);
    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'game.duplicate',
      resourceType: 'game',
      resourceId: game.id,
      afterData: { sourceGameId: gameId, newSlug: game.slug },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ game }, 201, cors);
  }

  // POST /api/admin/games/:id/publish (or status transition)
  if (action === 'publish' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:publish');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<{ status?: string }>(request);
    const targetStatus = body?.status ?? 'published';
    const allowedStatuses = new Set(['draft', 'testing', 'published', 'unpublished', 'archived']);
    if (!allowedStatuses.has(targetStatus)) {
      return errorResponse('Unsupported game status transition.', 400, cors, 'INVALID_STATUS');
    }

    const { data: rows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}&select=*`,
    );
    const existing = rows[0];
    if (!existing) return errorResponse('Game not found.', 404, cors, 'NOT_FOUND');

    if (targetStatus === 'published' && !isValidGameUrl(existing.game_url)) {
      return errorResponse(
        'Cannot publish a game without a valid HTML5 build URL.',
        400,
        cors,
        'MISSING_GAME_BUILD',
      );
    }

    const patch: Record<string, unknown> = { status: targetStatus, deleted_at: null };
    if (targetStatus === 'published') {
      patch.published_at = existing.published_at ?? new Date().toISOString();
    }

    const { data: updated } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}`,
      { method: 'PATCH', prefer: 'return=representation', body: patch },
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: `game.${targetStatus}`,
      resourceType: 'game',
      resourceId: gameId,
      beforeData: { status: existing.status },
      afterData: { status: targetStatus },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ game: mapDbGameToDto(updated[0]) }, 200, cors);
  }

  // POST /api/admin/games/:id/upload — Validate HTML5 ZIP, extract safely to R2, record version without breaking active build on failure
  if (action === 'upload' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:write');
    if (!auth.ok) return auth.response;

    const { data: rows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}&select=*`,
    );
    const game = rows[0];
    if (!game) return errorResponse('Game not found.', 404, cors, 'NOT_FOUND');

    const form = await request.formData();
    const file = getUploadedFile(form, 'package');
    const version = String(form.get('version') ?? game.game_version ?? '1.0.0').trim();
    const entryFile = String(form.get('entryFile') ?? game.entry_file ?? 'index.html').trim();
    const notes = String(form.get('notes') ?? '').trim();

    if (!file) {
      return errorResponse('Missing "package" ZIP file.', 400, cors, 'MISSING_FILE');
    }

    if (!/^[a-zA-Z0-9._-]{1,32}$/.test(version)) {
      return errorResponse('Invalid version format.', 400, cors, 'INVALID_VERSION');
    }

    const zipBytes = new Uint8Array(await file.arrayBuffer());
    const validation = await validateAndExtractGameZip(zipBytes, entryFile);

    if (!validation.ok) {
      // Record failed attempt in version history without touching active build
      await supabaseRest(env, 'game_versions?on_conflict=game_id,version', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates',
        body: {
          game_id: gameId,
          version: `${version}-failed-${Date.now().toString(36)}`,
          r2_prefix: '',
          entry_file: validation.entryFile,
          file_count: 0,
          total_bytes: zipBytes.byteLength,
          checksum_sha256: '',
          validation_status: 'failed',
          validation_notes: validation.error ?? 'Validation failed',
          is_active: false,
          created_by: auth.ctx.adminId,
        },
      });
      return errorResponse(validation.error ?? 'Invalid ZIP package.', 400, cors, 'ZIP_VALIDATION_FAILED');
    }

    if (!env.GAME_ASSETS) {
      return errorResponse(
        'Package passed validation, but Cloudflare R2 (GAME_ASSETS) is not bound yet. Configure r2_buckets in apps/api/wrangler.jsonc.',
        503,
        cors,
        'R2_NOT_BOUND',
        {
          validatedFileCount: validation.fileCount,
          totalBytes: validation.totalBytes,
          entryFile: validation.entryFile,
        },
      );
    }

    const r2Prefix = `games/${game.slug}/v${version}-${Date.now().toString(36)}`;

    // Upload files in small parallel batches to stay inside Worker subrequest limits
    const BATCH_SIZE = 10;
    for (let i = 0; i < validation.files.length; i += BATCH_SIZE) {
      const batch = validation.files.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map((entry) =>
          env.GAME_ASSETS!.put(`${r2Prefix}/${entry.path}`, entry.data, {
            httpMetadata: { contentType: entry.mimeType },
          }),
        ),
      );
    }

    // Deactivate previous active versions only after upload succeeded
    await supabaseRest(env, `game_versions?game_id=eq.${encodeURIComponent(gameId)}&is_active=eq.true`, {
      method: 'PATCH',
      body: { is_active: false },
    });

    const { data: versionRows } = await supabaseRest<unknown[]>(
      env,
      'game_versions?on_conflict=game_id,version',
      {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: {
          game_id: gameId,
          version,
          r2_prefix: r2Prefix,
          entry_file: validation.entryFile,
          file_count: validation.fileCount,
          total_bytes: validation.totalBytes,
          checksum_sha256: validation.checksumSha256,
          validation_status: 'passed',
          validation_notes: notes,
          is_active: true,
          created_by: auth.ctx.adminId,
        },
      },
    );

    const buildUrl = buildBuildUrl(request, env, r2Prefix, validation.entryFile);
    const nextStatus = game.status === 'published' ? 'published' : 'testing';

    const { data: updatedGameRows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          game_url: buildUrl,
          game_version: version,
          entry_file: validation.entryFile,
          asset_directory: r2Prefix,
          status: nextStatus,
        },
      },
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'game.upload_build',
      resourceType: 'game',
      resourceId: gameId,
      beforeData: { version: game.game_version, gameUrl: game.game_url },
      afterData: {
        version,
        r2Prefix,
        fileCount: validation.fileCount,
        totalBytes: validation.totalBytes,
        checksumSha256: validation.checksumSha256,
      },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse(
      {
        game: mapDbGameToDto(updatedGameRows[0]),
        version: versionRows[0],
        buildUrl,
      },
      200,
      cors,
    );
  }

  // POST /api/admin/games/:id/rollback
  if (action === 'rollback' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:write');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<{ versionId?: string }>(request);
    if (!body?.versionId) {
      return errorResponse('versionId is required.', 400, cors, 'VALIDATION_ERROR');
    }

    const { data: versionRows } = await supabaseRest<
      Array<{
        id: string;
        game_id: string;
        version: string;
        r2_prefix: string;
        entry_file: string;
        validation_status: string;
      }>
    >(
      env,
      `game_versions?id=eq.${encodeURIComponent(body.versionId)}&game_id=eq.${encodeURIComponent(gameId)}&select=*`,
    );

    const target = versionRows[0];
    if (!target || target.validation_status !== 'passed' || !target.r2_prefix) {
      return errorResponse('Target version is invalid or failed validation.', 400, cors, 'INVALID_VERSION');
    }

    await supabaseRest(env, `game_versions?game_id=eq.${encodeURIComponent(gameId)}`, {
      method: 'PATCH',
      body: { is_active: false },
    });
    await supabaseRest(env, `game_versions?id=eq.${encodeURIComponent(target.id)}`, {
      method: 'PATCH',
      body: { is_active: true },
    });

    const buildUrl = buildBuildUrl(request, env, target.r2_prefix, target.entry_file);
    const { data: updatedGameRows } = await supabaseRest<DbGameRow[]>(
      env,
      `games?id=eq.${encodeURIComponent(gameId)}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          game_url: buildUrl,
          game_version: target.version,
          entry_file: target.entry_file,
          asset_directory: target.r2_prefix,
        },
      },
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'game.rollback_version',
      resourceType: 'game',
      resourceId: gameId,
      afterData: { version: target.version, r2Prefix: target.r2_prefix },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ game: mapDbGameToDto(updatedGameRows[0]) }, 200, cors);
  }

  return null;
}

import { z } from 'zod';
import type { Env, RequestMeta } from '../types';
import { errorResponse, jsonResponse, parseJsonBody } from '../lib/http';
import { authenticateAdmin, writeAuditLog } from '../lib/security';
import { supabaseRest } from '../lib/supabaseAdmin';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const categorySchema = z.object({
  name: z.string().trim().min(2).max(50),
  slug: z.string().trim().regex(SLUG_REGEX),
  description: z.string().trim().max(500).default(''),
  icon: z.string().trim().min(1).max(40).default('Gamepad2'),
  iconUrl: z.string().trim().max(1000).default(''),
  bannerUrl: z.string().trim().max(1000).default(''),
  color: z.string().trim().max(32).default('#7856FF'),
  accentBg: z.string().trim().max(64).default('rgba(120, 86, 255, 0.18)'),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  isEnabled: z.boolean().default(true),
  seoTitle: z.string().trim().max(120).default(''),
  seoDescription: z.string().trim().max(320).default(''),
  canonicalUrl: z.string().trim().max(1000).default(''),
});

const categoryPatchSchema = categorySchema.partial();

interface DbCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  icon_url: string;
  banner_url: string;
  color: string;
  accent_bg: string;
  sort_order: number;
  is_enabled: boolean;
  seo_title: string;
  seo_description: string;
  canonical_url: string;
  created_at: string;
  updated_at: string;
}

export function mapDbCategoryToDto(row: DbCategoryRow) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    icon: row.icon,
    iconUrl: row.icon_url,
    bannerUrl: row.banner_url,
    color: row.color,
    accentBg: row.accent_bg,
    sortOrder: row.sort_order,
    isEnabled: row.is_enabled,
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    canonicalUrl: row.canonical_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function handleCategoryRoutes(
  request: Request,
  env: Env,
  meta: RequestMeta,
  cors: Record<string, string>,
  pathname: string,
): Promise<Response | null> {
  if (pathname === '/api/admin/categories' && request.method === 'GET') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'games:read');
    if (!auth.ok) return auth.response;

    const [{ data: cats }, { data: games }] = await Promise.all([
      supabaseRest<DbCategoryRow[]>(env, 'categories?order=sort_order.asc,name.asc&select=*'),
      supabaseRest<Array<{ id: string; category_id: string }>>(
        env,
        'games?deleted_at=is.null&select=id,category_id',
      ),
    ]);

    const countByCat = new Map<string, number>();
    for (const g of games) {
      countByCat.set(g.category_id, (countByCat.get(g.category_id) ?? 0) + 1);
    }

    return jsonResponse(
      {
        categories: cats.map((c) => ({
          ...mapDbCategoryToDto(c),
          gameCount: countByCat.get(c.id) ?? 0,
        })),
      },
      200,
      cors,
    );
  }

  if (pathname === '/api/admin/categories' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'categories:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request);
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid category payload.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    const d = parsed.data;
    const { data: created } = await supabaseRest<DbCategoryRow[]>(env, 'categories', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        name: d.name,
        slug: d.slug,
        description: d.description,
        icon: d.icon,
        icon_url: d.iconUrl,
        banner_url: d.bannerUrl,
        color: d.color,
        accent_bg: d.accentBg,
        sort_order: d.sortOrder,
        is_enabled: d.isEnabled,
        seo_title: d.seoTitle,
        seo_description: d.seoDescription,
        canonical_url: d.canonicalUrl,
      },
    });

    const cat = mapDbCategoryToDto(created[0]);
    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'category.create',
      resourceType: 'category',
      resourceId: cat.id,
      afterData: { name: cat.name, slug: cat.slug },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ category: cat }, 201, cors);
  }

  if (pathname === '/api/admin/categories/reorder' && request.method === 'POST') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'categories:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody<{ orderedIds?: string[] }>(request);
    if (!Array.isArray(body?.orderedIds) || body.orderedIds.length === 0) {
      return errorResponse('orderedIds array is required.', 400, cors, 'VALIDATION_ERROR');
    }

    await Promise.all(
      body.orderedIds.map((id, index) =>
        supabaseRest(env, `categories?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: { sort_order: index + 1 },
        }),
      ),
    );

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'category.reorder',
      resourceType: 'category',
      afterData: { orderedIds: body.orderedIds },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ ok: true }, 200, cors);
  }

  const match = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
  if (!match) return null;
  const catId = decodeURIComponent(match[1]);

  if (request.method === 'PATCH') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'categories:manage');
    if (!auth.ok) return auth.response;

    const body = await parseJsonBody(request);
    const parsed = categoryPatchSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse('Invalid category update.', 400, cors, 'VALIDATION_ERROR', parsed.error.flatten());
    }

    const d = parsed.data;
    const patch: Record<string, unknown> = {};
    if (d.name !== undefined) patch.name = d.name;
    if (d.slug !== undefined) patch.slug = d.slug;
    if (d.description !== undefined) patch.description = d.description;
    if (d.icon !== undefined) patch.icon = d.icon;
    if (d.iconUrl !== undefined) patch.icon_url = d.iconUrl;
    if (d.bannerUrl !== undefined) patch.banner_url = d.bannerUrl;
    if (d.color !== undefined) patch.color = d.color;
    if (d.accentBg !== undefined) patch.accent_bg = d.accentBg;
    if (d.sortOrder !== undefined) patch.sort_order = d.sortOrder;
    if (d.isEnabled !== undefined) patch.is_enabled = d.isEnabled;
    if (d.seoTitle !== undefined) patch.seo_title = d.seoTitle;
    if (d.seoDescription !== undefined) patch.seo_description = d.seoDescription;
    if (d.canonicalUrl !== undefined) patch.canonical_url = d.canonicalUrl;

    const { data: updated } = await supabaseRest<DbCategoryRow[]>(
      env,
      `categories?id=eq.${encodeURIComponent(catId)}`,
      { method: 'PATCH', prefer: 'return=representation', body: patch },
    );

    if (!updated[0]) return errorResponse('Category not found.', 404, cors, 'NOT_FOUND');

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'category.update',
      resourceType: 'category',
      resourceId: catId,
      afterData: patch,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ category: mapDbCategoryToDto(updated[0]) }, 200, cors);
  }

  if (request.method === 'DELETE') {
    const auth = await authenticateAdmin(request, env, meta, cors, 'categories:manage');
    if (!auth.ok) return auth.response;

    const url = new URL(request.url);
    const reassignTo = url.searchParams.get('reassignTo')?.trim();

    const { data: linkedGames, count } = await supabaseRest<Array<{ id: string }>>(
      env,
      `games?category_id=eq.${encodeURIComponent(catId)}&deleted_at=is.null&select=id`,
      { prefer: 'count=exact' },
    );

    const gameCount = count ?? linkedGames.length;
    if (gameCount > 0) {
      if (!reassignTo || reassignTo === catId) {
        return errorResponse(
          `Cannot delete category with ${gameCount} assigned game(s). Provide reassignTo category first.`,
          409,
          cors,
          'CATEGORY_HAS_GAMES',
          { gameCount },
        );
      }

      await supabaseRest(env, `games?category_id=eq.${encodeURIComponent(catId)}`, {
        method: 'PATCH',
        body: { category_id: reassignTo },
      });
    }

    await supabaseRest(env, `categories?id=eq.${encodeURIComponent(catId)}`, {
      method: 'DELETE',
    });

    await writeAuditLog(env, {
      adminId: auth.ctx.adminId,
      adminEmail: auth.ctx.email,
      action: 'category.delete',
      resourceType: 'category',
      resourceId: catId,
      afterData: { reassignedGames: gameCount, reassignTo: reassignTo ?? null },
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return jsonResponse({ deleted: true, reassignedGames: gameCount }, 200, cors);
  }

  return null;
}

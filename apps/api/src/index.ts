/**
 * Arcadex API — Cloudflare Worker
 * Routes:
 *  - /api/health
 *  - /api/admin/auth/*, /api/admin/games/*, /api/admin/categories/*, /api/admin/users/*
 *  - /api/admin/ads/*, /api/admin/analytics/*, /api/admin/leaderboards/*, /api/admin/challenges/*
 *  - /api/admin/cms/*, /api/admin/seo, /api/admin/settings, /api/admin/roles/*, /api/admin/admins/*, /api/admin/audit-logs
 *  - /api/public/*, /api/games, /api/categories, /play/*
 */

import type { Env } from './types';
import {
  buildRequestMeta,
  errorResponse,
  getCorsHeaders,
  jsonResponse,
  log,
} from './lib/http';
import { isSupabaseAdminConfigured, SupabaseHttpError } from './lib/supabaseAdmin';
import { handleAuthRoutes } from './routes/auth';
import { handleGameRoutes } from './routes/games';
import { handleCategoryRoutes } from './routes/categories';
import { handleUserRoutes } from './routes/users';
import { handleAdsRoutes } from './routes/ads';
import { handleAnalyticsRoutes } from './routes/analytics';
import { handleOperationsRoutes } from './routes/operations';
import { handlePublicRoutes } from './routes/public';

export type { Env };

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const cors = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const meta = await buildRequestMeta(request);

    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        log('info', 'health_check', { requestId: meta.requestId, path: url.pathname });
        return jsonResponse(
          {
            status: 'ok',
            service: 'arcadex-api',
            environment: env.ENVIRONMENT,
            supabaseConfigured: isSupabaseAdminConfigured(env),
            r2Bound: Boolean(env.GAME_ASSETS),
            timestamp: new Date().toISOString(),
          },
          200,
          cors,
        );
      }

      const handlers = [
        handleAuthRoutes,
        handleGameRoutes,
        handleCategoryRoutes,
        handleUserRoutes,
        handleAdsRoutes,
        handleAnalyticsRoutes,
        handleOperationsRoutes,
        handlePublicRoutes,
      ];

      for (const handler of handlers) {
        const res = await handler(request, env, meta, cors, url.pathname);
        if (res) return res;
      }

      return errorResponse(`Not Found: ${url.pathname}`, 404, cors, 'NOT_FOUND');
    } catch (err) {
      if (err instanceof SupabaseHttpError) {
        log('warn', 'supabase_http_error', {
          requestId: meta.requestId,
          status: err.status,
          message: err.message,
        });
        return errorResponse(err.message, err.status >= 400 && err.status < 600 ? err.status : 502, cors, 'UPSTREAM_ERROR');
      }

      log('error', 'unhandled_worker_error', {
        requestId: meta.requestId,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      return errorResponse('Internal Server Error', 500, cors, 'INTERNAL_ERROR', {
        requestId: meta.requestId,
      });
    }
  },
} satisfies ExportedHandler<Env>;

/**
 * Arcadex API — Cloudflare Worker
 * Prepares future endpoints for:
 *  - Public catalog reads (/api/health, /api/games, /api/categories)
 *  - Admin R2 upload signing (/api/admin/upload-url) [JWT + RBAC protected]
 *  - Rate limiting preparation (plug Cloudflare Rate Limiting binding or KV)
 *
 * No service-role secrets are hardcoded here. Set SUPABASE_URL and
 * SUPABASE_SERVICE_ROLE_KEY via `wrangler secret put`.
 */

export interface Env {
  ENVIRONMENT: string;
  ALLOWED_ORIGINS?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GAME_ASSETS?: R2Bucket;
}

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function log(level: 'info' | 'warn' | 'error', event: string, meta: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, event, ...meta }));
}

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (origin && allowed.includes(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      Vary: 'Origin',
    };
  }

  return {};
}

function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...DEFAULT_HEADERS, ...corsHeaders },
  });
}

function checkAdminAuthHeader(request: Request): { ok: boolean; error?: string } {
  const auth = request.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ') || auth.length < 20) {
    return { ok: false, error: 'Missing or invalid Bearer token.' };
  }
  return { ok: true };
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const cors = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const requestId = crypto.randomUUID();

    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        log('info', 'health_check', { requestId, path: url.pathname });
        return jsonResponse(
          {
            status: 'ok',
            service: 'arcadex-api',
            environment: env.ENVIRONMENT,
            supabaseConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY),
            r2Bound: Boolean(env.GAME_ASSETS),
            timestamp: new Date().toISOString(),
          },
          200,
          cors,
        );
      }

      if (url.pathname === '/api/games' && request.method === 'GET') {
        // Placeholder empty catalogue response until Supabase secrets are wired.
        // Replace with Supabase REST/SDK query scoped to status = 'published'.
        return jsonResponse(
          {
            games: [],
            total: 0,
            source: env.SUPABASE_URL ? 'supabase-pending-wiring' : 'empty-mvp-foundation',
          },
          200,
          cors,
        );
      }

      if (url.pathname === '/api/categories' && request.method === 'GET') {
        return jsonResponse(
          {
            categories: [],
            note: 'Connect SUPABASE_URL to serve live PostgreSQL categories from Worker API.',
          },
          200,
          cors,
        );
      }

      if (url.pathname === '/api/admin/upload-url' && request.method === 'POST') {
        const authCheck = checkAdminAuthHeader(request);
        if (!authCheck.ok) {
          return jsonResponse({ error: authCheck.error }, 401, cors);
        }

        if (!env.GAME_ASSETS) {
          return jsonResponse(
            {
              error: 'R2 GAME_ASSETS binding is not configured yet.',
              hint: 'Create an R2 bucket and uncomment r2_buckets in apps/api/wrangler.jsonc.',
            },
            501,
            cors,
          );
        }

        return jsonResponse(
          {
            status: 'ready',
            message: 'Verify Supabase JWT + admin_roles before issuing signed R2 upload keys.',
          },
          501,
          cors,
        );
      }

      return jsonResponse({ error: 'Not Found', path: url.pathname }, 404, cors);
    } catch (err) {
      log('error', 'unhandled_worker_error', {
        requestId,
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      return jsonResponse({ error: 'Internal Server Error', requestId }, 500, cors);
    }
  },
} satisfies ExportedHandler<Env>;

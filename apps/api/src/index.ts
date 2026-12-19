/**
 * Arcadex API — Cloudflare Worker
 * Prepares future endpoints for:
 *  - Public catalog reads (/api/health, /api/games, /api/categories)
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
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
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

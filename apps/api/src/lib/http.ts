import type { Env, RequestMeta } from '../types';

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Cache-Control': 'no-store',
};

export function log(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {},
): void {
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, event, ...meta }));
}

export function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const isLocalDev =
    env.ENVIRONMENT === 'development' &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

  if (origin && (allowed.includes(origin) || isLocalDev)) {
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
  }

  return {};
}

export function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Record<string, string> = {},
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...SECURITY_HEADERS,
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

export function errorResponse(
  message: string,
  status: number,
  corsHeaders: Record<string, string> = {},
  code?: string,
  details?: unknown,
): Response {
  return jsonResponse(
    {
      error: message,
      ...(code ? { code } : {}),
      ...(details !== undefined ? { details } : {}),
    },
    status,
    corsHeaders,
  );
}

export async function sha256Hex(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function parseDeviceAndBrowser(userAgent: string): {
  deviceType: 'desktop' | 'mobile' | 'tablet';
  browser: string;
} {
  const ua = userAgent.toLowerCase();
  const deviceType: 'desktop' | 'mobile' | 'tablet' = /ipad|tablet|playbook|silk/.test(ua)
    ? 'tablet'
    : /mobile|iphone|ipod|android/.test(ua)
      ? 'mobile'
      : 'desktop';

  let browser = 'Other';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/') || ua.includes('crios/')) browser = 'Chrome';
  else if (ua.includes('firefox/') || ua.includes('fxios/')) browser = 'Firefox';
  else if (ua.includes('safari/') && !ua.includes('chrome/')) browser = 'Safari';

  return { deviceType, browser };
}

export async function buildRequestMeta(request: Request): Promise<RequestMeta> {
  const ip =
    request.headers.get('CF-Connecting-IP') ??
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown';
  const userAgent = (request.headers.get('User-Agent') ?? '').slice(0, 300);
  const country = (request.headers.get('CF-IPCountry') ?? 'XX').toUpperCase().slice(0, 8);
  const { deviceType, browser } = parseDeviceAndBrowser(userAgent);
  return {
    requestId: crypto.randomUUID(),
    ipHash: await sha256Hex(`arcadex-ip:${ip}`),
    userAgent,
    country,
    deviceType,
    browser,
  };
}

export async function parseJsonBody<T = Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

import type { Env } from '../types';

export class SupabaseHttpError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export interface SupabaseAuthUser {
  id: string;
  email?: string;
  phone?: string;
  created_at?: string;
  last_sign_in_at?: string;
  banned_until?: string;
  user_metadata?: Record<string, unknown>;
}

export function isSupabaseAdminConfigured(env: Env): boolean {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}

function getBaseAndKey(env: Env): { baseUrl: string; serviceKey: string } {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new SupabaseHttpError('Supabase server credentials are not configured.', 503, null);
  }
  return {
    baseUrl: env.SUPABASE_URL.replace(/\/+$/, ''),
    serviceKey: env.SUPABASE_SERVICE_ROLE_KEY,
  };
}

export async function supabaseRest<T = unknown>(
  env: Env,
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    prefer?: string;
    headers?: Record<string, string>;
  } = {},
): Promise<{ data: T; count: number | null }> {
  const { baseUrl, serviceKey } = getBaseAndKey(env);
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    ...options.headers,
  };
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }

  const res = await fetch(`${baseUrl}/rest/v1/${path.replace(/^\/+/, '')}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentRange = res.headers.get('Content-Range');
  let count: number | null = null;
  if (contentRange && contentRange.includes('/')) {
    const rawTotal = contentRange.split('/')[1];
    const parsed = Number(rawTotal);
    if (Number.isFinite(parsed)) count = parsed;
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const msg =
      parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : `Supabase REST error (${res.status})`;
    throw new SupabaseHttpError(msg, res.status, parsed);
  }

  return { data: parsed as T, count };
}

export async function verifySupabaseJwt(
  env: Env,
  jwt: string,
): Promise<{ user: SupabaseAuthUser; iat: number }> {
  const { baseUrl, serviceKey } = getBaseAndKey(env);
  const res = await fetch(`${baseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${jwt}`,
    },
  });

  if (!res.ok) {
    throw new SupabaseHttpError('Invalid or expired session token.', 401, null);
  }

  const user = (await res.json()) as SupabaseAuthUser;
  let iat = Math.floor(Date.now() / 1000);
  try {
    const parts = jwt.split('.');
    if (parts.length === 3) {
      const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
      const payload = JSON.parse(payloadJson) as { iat?: number };
      if (typeof payload.iat === 'number') iat = payload.iat;
    }
  } catch {
    // Fallback to current timestamp if JWT payload decode fails
  }

  return { user, iat };
}

export async function authAdminRequest<T = unknown>(
  env: Env,
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: unknown,
): Promise<T> {
  const { baseUrl, serviceKey } = getBaseAndKey(env);
  const res = await fetch(`${baseUrl}/auth/v1/admin/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  if (!res.ok) {
    const msg =
      parsed && typeof parsed === 'object' && 'msg' in parsed
        ? String((parsed as { msg: unknown }).msg)
        : parsed && typeof parsed === 'object' && 'message' in parsed
          ? String((parsed as { message: unknown }).message)
          : `Supabase Auth Admin error (${res.status})`;
    throw new SupabaseHttpError(msg, res.status, parsed);
  }

  return parsed as T;
}

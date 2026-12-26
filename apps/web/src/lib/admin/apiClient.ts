import { getSupabaseClient, isLocalDevMockMode } from '@/lib/supabase';

export class AdminApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.PUBLIC_API_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8787';
    }
  }
  return '';
}

async function getAccessToken(): Promise<string | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function adminFetch<T = unknown>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    isFormData?: boolean;
    skipAuth?: boolean;
  } = {},
): Promise<T> {
  if (import.meta.env.DEV && isLocalDevMockMode()) {
    const { mockAdminFetch } = await import('./localMockApi');
    return mockAdminFetch<T>(path, options);
  }
  const base = getApiBaseUrl();
  const headers: Record<string, string> = {};

  if (!options.skipAuth) {
    const token = await getAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let payload: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.isFormData && options.body instanceof FormData) {
      payload = options.body;
    } else {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(options.body);
    }
  }

  const res = await fetch(`${base}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: payload,
  });

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { error: text };
    }
  }

  if (!res.ok) {
    const errObj = (json && typeof json === 'object' ? json : {}) as {
      error?: string;
      code?: string;
      details?: unknown;
    };

    if (res.status === 401 && !options.skipAuth && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('arcadex:admin-session-expired'));
    }

    throw new AdminApiError(
      errObj.error || `Request failed (${res.status})`,
      res.status,
      errObj.code,
      errObj.details,
    );
  }

  return json as T;
}

export async function adminDownloadCsv(path: string, filename: string): Promise<void> {
  if (import.meta.env.DEV && isLocalDevMockMode()) {
    const { mockAdminDownloadCsv } = await import('./localMockApi');
    mockAdminDownloadCsv(filename);
    return;
  }
  const base = getApiBaseUrl();
  const token = await getAccessToken();
  const res = await fetch(`${base}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new AdminApiError(`CSV export failed (${res.status})`, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

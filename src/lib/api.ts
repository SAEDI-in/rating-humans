/* Thin client for the SAEDI API. Same-origin (`/api/v1`, proxied by next.config.ts), cookie session,
   and the double-submit CSRF header the API expects on every state-changing request. */

const BASE = '/api/v1';
const CSRF_COOKIE = 'saedi_csrf';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function csrfToken(): string {
  if (typeof document === 'undefined') return '';
  const hit = document.cookie.split('; ').find((c) => c.startsWith(CSRF_COOKIE + '='));
  return hit ? decodeURIComponent(hit.slice(CSRF_COOKIE.length + 1)) : '';
}

export async function api<T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') {
    const token = csrfToken();
    if (token) headers['X-CSRF-Token'] = token;
  }
  let res: Response;
  try {
    res = await fetch(BASE + path, { method, headers, credentials: 'include', body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'network', 'Could not reach SAEDI. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? `Request failed (${res.status}).`);
  }
  return data as T;
}

export const get = <T,>(path: string) => api<T>('GET', path);
export const post = <T,>(path: string, body?: unknown) => api<T>('POST', path, body ?? {});
export const put = <T,>(path: string, body?: unknown) => api<T>('PUT', path, body ?? {});
export const patch = <T,>(path: string, body?: unknown) => api<T>('PATCH', path, body ?? {});
export const del = <T,>(path: string) => api<T>('DELETE', path);

/* Multipart upload (files). The browser sets the boundary; we only add the CSRF header. */
export async function upload<T = unknown>(path: string, form: FormData): Promise<T> {
  const token = csrfToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, { method: 'POST', credentials: 'include', headers: token ? { 'X-CSRF-Token': token } : {}, body: form });
  } catch {
    throw new ApiError(0, 'network', 'Could not reach SAEDI. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string } } | null)?.error;
    const fallback = res.status === 413 ? 'That file is too large.' : `Upload failed (${res.status}).`;
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? fallback);
  }
  return data as T;
}

export const apiUrl = (path: string) => BASE + path;

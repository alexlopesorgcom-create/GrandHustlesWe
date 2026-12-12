/** Browser-side fetch helper: JSON in/out, CSRF header from the double-submit cookie, typed errors. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details: { fields?: Record<string, string>; latest?: unknown } | null,
  ) {
    super(message);
  }
}

function csrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)shv_csrf=([^;]+)/);
  return m ? decodeURIComponent(m[1]!) : '';
}

export async function api<T>(url: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' };
  const method = init.method ?? (init.body !== undefined || init.form ? 'POST' : 'GET');
  if (method !== 'GET') headers['x-csrf-token'] = csrfToken();
  let body: BodyInit | undefined;
  if (init.form) body = init.form;
  else if (init.body !== undefined) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(init.body);
  }
  let res: Response;
  try {
    res = await fetch(url, { method, headers, body, cache: 'no-store', credentials: 'same-origin' });
  } catch {
    throw new ApiError('Sin conexión con el servidor. Revisa tu red e inténtalo de nuevo.', 0, 'network', null);
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: { message: string; code: string; details: ApiError['details'] } }) | null;
  if (!res.ok) {
    const e = data?.error;
    if (res.status === 401 && typeof window !== 'undefined' && window.location.pathname.startsWith('/control') && !url.startsWith('/api/auth/') && window.location.pathname !== '/control/login') {
      window.location.href = `/control/login?next=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new ApiError(e?.message ?? `Error ${res.status}`, res.status, e?.code ?? 'error', e?.details ?? null);
  }
  return data as T;
}

/** Random idempotency key (base64url, 24 bytes). */
export function idempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

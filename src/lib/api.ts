const API_BASE = import.meta.env?.VITE_API_URL || '/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type WakingListener = (waking: boolean) => void;
const wakingListeners = new Set<WakingListener>();
let activeWakingRequests = 0;

export function subscribeServerWaking(listener: WakingListener): () => void {
  wakingListeners.add(listener);
  return () => {
    wakingListeners.delete(listener);
  };
}

function setWaking(waking: boolean) {
  wakingListeners.forEach((fn) => fn(waking));
}

let refreshingPromise: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!refreshingPromise) {
    refreshingPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshingPromise = null;
      });
  }
  return refreshingPromise;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true,
  wakeRetriesLeft = 1,
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers = new Headers(options.headers || {});
  if (!isFormData && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  let res: Response;
  let markedWaking = false;
  const wakeHintTimer = setTimeout(() => {
    activeWakingRequests += 1;
    markedWaking = true;
    setWaking(true);
  }, 2800);

  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    });
  } catch (networkErr) {
    clearTimeout(wakeHintTimer);
    if (markedWaking) {
      activeWakingRequests = Math.max(0, activeWakingRequests - 1);
      if (activeWakingRequests === 0) setWaking(false);
    }
    if (wakeRetriesLeft > 0 && navigator.onLine) {
      setWaking(true);
      await new Promise((r) => setTimeout(r, 3000));
      setWaking(false);
      return apiFetch<T>(path, options, retryOn401, wakeRetriesLeft - 1);
    }
    throw networkErr;
  } finally {
    clearTimeout(wakeHintTimer);
    if (markedWaking) {
      activeWakingRequests = Math.max(0, activeWakingRequests - 1);
      if (activeWakingRequests === 0) setWaking(false);
    }
  }

  // Handle sleeping free-tier Render instance returning 502/503/504 during cold start
  if ((res.status === 502 || res.status === 503 || res.status === 504) && wakeRetriesLeft > 0) {
    setWaking(true);
    await new Promise((r) => setTimeout(r, 3500));
    setWaking(false);
    return apiFetch<T>(path, options, retryOn401, wakeRetriesLeft - 1);
  }

  if (res.status === 401 && retryOn401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return apiFetch<T>(path, options, false, wakeRetriesLeft);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const errObj = data?.error;
    throw new ApiError(
      res.status,
      errObj?.code || 'REQUEST_FAILED',
      errObj?.message || `Request failed (${res.status})`,
      errObj?.details,
    );
  }

  return data as T;
}

export function getApiUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  if (path.startsWith('/api')) {
    const base = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : API_BASE;
    return `${base}${path}`;
  }
  return `${API_BASE}${path}`;
}

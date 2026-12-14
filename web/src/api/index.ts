import { localProblem, Problem } from './problem';
import type { FieldProblem } from './problem';
import { apiRoots } from './paths';

export { asProblem, localProblem, Problem } from './problem';
export type { FieldProblem } from './problem';
export type * from './contracts';

const tokenKey = 'leetkob.session';
const expiredKey = 'leetkob.sessionExpired';
const subscribers = new Set<() => void>();
type SessionEndReason = 'expired' | 'logout' | 'password-changed';
let endReason: SessionEndReason | undefined;

export function readToken(): string | null {
  return localStorage.getItem(tokenKey);
}

export function sessionExpired(): boolean {
  return sessionStorage.getItem(expiredKey) === '1';
}

export function sessionEndReason(): SessionEndReason | undefined {
  return endReason;
}

export function saveToken(
  token: string | null,
  reason?: SessionEndReason,
): void {
  // Logout is a navigation event in this document. A later direct page load
  // must still be able to return to its requested URL after login.
  endReason = token === null ? reason : undefined;
  if (endReason === 'expired') sessionStorage.setItem(expiredKey, '1');
  else sessionStorage.removeItem(expiredKey);
  if (token === null) localStorage.removeItem(tokenKey);
  else localStorage.setItem(tokenKey, token);
  for (const subscriber of subscribers) subscriber();
}

export function subscribeToSession(subscriber: () => void): () => void {
  subscribers.add(subscriber);
  function sync(event: StorageEvent) {
    if (event.key === tokenKey || event.key === null) {
      if (readToken()) {
        endReason = undefined;
        sessionStorage.removeItem(expiredKey);
      }
      subscriber();
    }
  }
  window.addEventListener('storage', sync);
  return () => {
    subscribers.delete(subscriber);
    window.removeEventListener('storage', sync);
  };
}

type RequestOptions = RequestInit & {
  auth?: boolean;
  json?: unknown;
  unauthorizedReason?: SessionEndReason;
};

const roots: ReadonlySet<string> = new Set(apiRoots);

async function requestResponse(
  path: string,
  options: RequestOptions = {},
  accept = 'application/json, application/problem+json',
): Promise<Response> {
  const url = new URL(path, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    !roots.has(url.pathname.split('/')[1] ?? '')
  ) {
    throw new TypeError('Đường dẫn API phải ở cùng origin');
  }

  const {
    auth = true,
    json,
    unauthorizedReason = 'expired',
    ...init
  } = options;
  const token = auth ? readToken() : null;
  const headers = new Headers(init.headers);
  headers.set('Accept', accept);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  else headers.delete('Authorization');
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json');
    init.body = JSON.stringify(json);
  }

  let response: Response;
  try {
    response = await fetch(url.pathname + url.search, {
      ...init,
      headers,
      redirect: 'error',
    });
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw localProblem('network', 'Không kết nối được máy chủ', 0);
  }

  if (response.status === 401 && token && token === readToken())
    saveToken(null, unauthorizedReason);
  if (!response.ok) throw await responseProblem(response);
  return response;
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const response = await requestResponse(path, options);
  if (response.status === 204) return undefined as T;
  try {
    return (await response.json()) as T;
  } catch {
    throw localProblem('internal', 'Phản hồi không hợp lệ', response.status);
  }
}

const spreadsheetTypes = {
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
} as const;
export type SpreadsheetFormat = keyof typeof spreadsheetTypes;

export async function downloadSpreadsheet(
  path: string,
  format: SpreadsheetFormat,
): Promise<void> {
  const type = spreadsheetTypes[format];
  const response = await requestResponse(
    path,
    {},
    `${type}, application/problem+json`,
  );
  const filename =
    /^attachment;\s*filename="([A-Za-z0-9_-]+\.(?:csv|xlsx))"$/i.exec(
      response.headers.get('Content-Disposition') ?? '',
    )?.[1];
  if (
    response.headers.get('Content-Type')?.split(';')[0]?.trim() !== type ||
    !filename?.toLowerCase().endsWith(`.${format}`)
  )
    throw localProblem(
      'internal',
      'Máy chủ không trả đúng định dạng bảng điểm.',
      response.status,
    );

  const objectUrl = URL.createObjectURL(await response.blob());
  const download = document.createElement('a');
  download.href = objectUrl;
  download.download = filename;
  document.body.append(download);
  try {
    download.click();
  } finally {
    download.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}

export async function openEventStream(path: string, signal: AbortSignal) {
  const response = await requestResponse(path, { signal }, 'text/event-stream');
  if (
    response.headers.get('Content-Type')?.split(';')[0]?.trim() !==
      'text/event-stream' ||
    !response.body
  ) {
    await response.body?.cancel();
    throw localProblem(
      'internal',
      'Phản hồi trực tiếp không hợp lệ',
      response.status,
    );
  }
  return response.body;
}

async function responseProblem(response: Response): Promise<Problem> {
  if (
    response.headers.get('Content-Type')?.split(';')[0]?.trim() ===
    'application/problem+json'
  ) {
    const body: {
      type?: string;
      title?: string;
      detail?: string;
      errors?: FieldProblem[];
      pendingCount?: number;
      deadline?: string;
      appealDeadline?: string;
      appealId?: string;
      appealStatus?: unknown;
    } | null = await response.json().catch(() => null);
    if (typeof body?.type === 'string' && typeof body.title === 'string') {
      const extensions: Problem['extensions'] = {};
      if (typeof body.pendingCount === 'number')
        extensions.pendingCount = body.pendingCount;
      if (typeof body.deadline === 'string')
        extensions.deadline = body.deadline;
      if (typeof body.appealDeadline === 'string')
        extensions.appealDeadline = body.appealDeadline;
      if (typeof body.appealId === 'string')
        extensions.appealId = body.appealId;
      if (
        body.appealStatus === 'pending' ||
        body.appealStatus === 'accepted' ||
        body.appealStatus === 'rejected'
      )
        extensions.appealStatus = body.appealStatus;
      const retryAfter = response.headers.get('Retry-After');
      if (retryAfter) extensions.retryAfter = retryAfter;

      return new Problem(
        body.type,
        body.title,
        response.status,
        typeof body.detail === 'string' ? body.detail : '',
        Array.isArray(body.errors) ? body.errors : [],
        extensions,
      );
    }
  }

  const slug =
    { 401: 'unauthenticated', 403: 'forbidden', 404: 'not-found' }[
      response.status as 401 | 403 | 404
    ] ?? (response.status >= 500 ? 'internal' : `http-${response.status}`);
  return localProblem(
    slug,
    response.statusText || 'Có lỗi không mong đợi',
    response.status,
  );
}

import type { Provider } from './catalog';
import type { Job, Session, Settings } from './studio';

export type TabKeys = Partial<Record<Provider, string>>;
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function api<T>(
  path: string,
  method = 'GET',
  body?: FormData | Record<string, unknown>,
  key?: string,
): Promise<T> {
  const form = body instanceof FormData;
  const response = await fetch('/api/' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      'X-Phottly': 'studio',
      ...(key ? { 'X-Provider-Key': key } : {}),
      ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
    },
    body: form ? body : body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new ApiError(
      response.status,
      data?.error ?? 'The studio is not responding. Check your connection.',
    );
  return data;
}

export const getSession = () => api<Session>('session');
export const unlock = (password: string) => api('session', 'POST', { password });
export const lock = () => api('session', 'DELETE');
export const getJobs = (before?: number) =>
  api<{ jobs: Job[]; cursor: number | null }>('jobs' + (before ? '?before=' + before : ''));
export const refreshJob = (job: Job, keys: TabKeys) =>
  api<Job>(
    'jobs/' + job.id,
    'POST',
    undefined,
    job.keySource === 'tab' ? keys[job.settings.provider] : undefined,
  );
export const setFavorite = (job: Job) => api<Job>('jobs/' + job.id, 'PATCH', { favorite: !job.favorite });
export const deleteJob = (id: string) => api<void>('jobs/' + id, 'DELETE');

export function createBatch(settings: Settings, files: File[], key?: string) {
  const form = new FormData();
  form.set('batch', crypto.randomUUID());
  form.set('settings', JSON.stringify(settings));
  files.forEach((file) => form.append('image', file, 'reference'));
  return api<{ jobs: Job[] }>('jobs', 'POST', form, key);
}

export function message(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : 'Connection interrupted. Check the library before generating again.';
}

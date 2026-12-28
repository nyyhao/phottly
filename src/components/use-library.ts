import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, deleteJob, getJobs, message, refreshJob, setFavorite, type TabKeys } from '@/lib/client';
import { isPending, type Job } from '@/lib/studio';

export function mergeJobs(current: Job[], incoming: Job[]) {
  const rows = new Map(current.map((item) => [item.id, item]));
  for (const entry of incoming) {
    const old = rows.get(entry.id);
    if (old && !isPending(old) && isPending(entry)) continue;
    rows.set(entry.id, entry);
  }
  return [...rows.values()].sort((a, b) => b.createdAt - a.createdAt || a.index - b.index);
}

export function useLibrary(
  keys: TabKeys,
  notice: (message: string) => void,
  reauth: () => void,
  account?: string,
) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selected, select] = useState<string | null>(null);
  const removed = useRef(new Set<string>());
  const merge = useCallback(
    (incoming: Job[]) =>
      setJobs((old) =>
        mergeJobs(
          old,
          incoming.filter((item) => !removed.current.has(item.id)),
        ),
      ),
    [],
  );
  const report = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) reauth();
      else notice(message(err));
    },
    [notice, reauth],
  );

  const load = useCallback(
    async (before?: number) => {
      setLoading(true);
      setLoadError(false);
      try {
        const data = await getJobs(before, account);
        merge(data.jobs);
        setCursor((old) => (!before && old && data.cursor ? Math.min(data.cursor, old) : data.cursor));
      } catch (error) {
        setLoadError(true);
        report(error);
      } finally {
        setLoading(false);
      }
    },
    [merge, report, account],
  );
  useEffect(() => {
    void load();
  }, [load]);

  // One poll per active job. No background work is needed for completed media.
  const latest = useRef(jobs);
  useEffect(() => {
    latest.current = jobs;
  }, [jobs]);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const running = latest.current.filter(
        (job) =>
          isPending(job) &&
          (job.state === 'submitting' || job.keySource === 'server' || keys[job.settings.provider]),
      );
      let backoff = false;
      await Promise.all(
        running.map(async (job) => {
          try {
            const next = await refreshJob(job, keys, account);
            if (active) merge([next]);
          } catch (error) {
            if (!active) return;
            if (error instanceof ApiError && error.status === 404) {
              setJobs((list) => list.filter((j) => j.id !== job.id));
            } else if (!backoff) {
              backoff = true;
              report(error);
            }
          }
        }),
      );
      if (active) timer = setTimeout(poll, backoff ? 16_000 : 5_000);
    };
    timer = setTimeout(poll, 1000);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [keys, merge, report, account]);

  async function favorite(job: Job) {
    try {
      merge([await setFavorite(job, account)]);
    } catch (err) {
      report(err);
    }
  }
  async function remove(job: Job) {
    try {
      await deleteJob(job.id, account);
      removed.current.add(job.id);
      setJobs((rows) => rows.filter((item) => item.id !== job.id));
      select((id) => (id === job.id ? null : id));
      notice('Removed from your library.');
    } catch (err) {
      report(err);
    }
  }
  const loadMore = useCallback(() => {
    if (cursor && !loading) void load(cursor);
  }, [cursor, load, loading]);
  return {
    jobs,
    more: !!cursor,
    loading,
    loadError,
    job: jobs.find((j) => j.id === selected),
    select,
    merge,
    load,
    favorite,
    remove,
    loadMore,
  };
}

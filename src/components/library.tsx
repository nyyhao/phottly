import { useState, useEffect } from 'react';
import { Clapperboard, Download, Heart, Images, Search, Trash2, TriangleAlert } from './icons';
import Image from 'next/image';
import { fileUrl, isPending, modes, type Job } from '@/lib/studio';
import { modelLabel, providers } from '@/lib/catalog';
import { IconButton, Spinner } from './primitives';
import { BarbedHeart } from './mosh/brand';
import { useTheme } from './theme';

export function Thumbnail({ job }: { job: Job }) {
  if (isPending(job))
    return (
      <span className="thumb-status">
        <Spinner />
      </span>
    );
  if (job.state === 'failed')
    return (
      <span className="thumb-status">
        <TriangleAlert size={18} />
      </span>
    );
  if (job.settings.mode === 'video')
    return (
      <>
        <video src={fileUrl(job.id) + '#t=0.1'} muted playsInline preload="metadata" aria-hidden="true" />
        <span className="video-flag" aria-hidden="true">
          <Clapperboard size={13} />
          {job.settings.seconds}s
        </span>
      </>
    );
  return <Image src={fileUrl(job.id) + '?preview'} fill unoptimized alt="" draggable={false} />;
}

export function DownloadButton({ job }: { job: Job }) {
  return (
    <a
      className="icon-btn"
      aria-label="Download"
      title="Download"
      download
      href={fileUrl(job.id) + '?download'}
    >
      <Download size={18} />
    </a>
  );
}

export function ImageLibrary({
  jobs,
  more,
  loading,
  loadError,
  onMore,
  onOpen,
  onFavorite,
  onDelete,
  onCreate,
}: {
  jobs: Job[];
  more: boolean;
  loading: boolean;
  loadError: boolean;
  onMore: () => void;
  onOpen: (job: Job) => void;
  onFavorite: (job: Job) => void;
  onDelete: (job: Job) => void;
  onCreate: () => void;
}) {
  const [query, search] = useState('');
  const { theme } = useTheme();
  const [filter, choose] = useState('All');
  const filtered = jobs.filter((job) => {
    const { mode, model, provider, prompt } = job.settings;
    const match = [modes[mode].label, modelLabel(model), providers[provider].name, prompt]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    return (
      match &&
      (filter === 'All' ||
        (filter === 'Favorites' ? job.favorite : filter === 'Videos' ? mode === 'video' : mode !== 'video'))
    );
  });
  const searching = !!(query.trim() || filter !== 'All') && more && filtered.length < 60 && !loadError;
  useEffect(() => {
    if (!searching || loading) return;
    const timer = setTimeout(onMore, 150);
    return () => clearTimeout(timer);
  }, [searching, loading, onMore]);
  return (
    <main className="library">
      <div className="library-title">
        <h1>Library</h1>
        <label className="search">
          <Search size={16} />
          <input
            aria-label="Search library"
            type="search"
            value={query}
            onChange={(event) => search(event.target.value)}
            placeholder="Search your library"
          />
        </label>
      </div>
      <div className="filters" role="group" aria-label="Filter library">
        {['All', 'Images', 'Videos', 'Favorites'].map((label) => (
          <button key={label} aria-pressed={filter === label} onClick={() => choose(label)}>
            {label}
          </button>
        ))}
      </div>
      {!filtered.length ? (
        <div className="empty-library">
          {theme === 'mosh' ? <BarbedHeart /> : <Images size={35} strokeWidth={1.5} />}
          <h2>
            {loadError
              ? 'Could not load library'
              : searching || loading
                ? 'Checking library…'
                : jobs.length
                  ? 'No matches'
                  : 'Your library is empty'}
          </h2>
          <p>
            {loadError || searching || loading
              ? ''
              : jobs.length
                ? 'Try changing the search or filters.'
                : 'Your generated images and videos will appear here.'}
          </p>
          {!jobs.length && !loading && !loadError && (
            <button className="secondary" onClick={onCreate}>
              Open studio
            </button>
          )}
        </div>
      ) : (
        <ul className="library-grid">
          {filtered.map((job) => {
            const label = job.settings.prompt || modes[job.settings.mode].label;
            return (
              <li key={job.id}>
                <button className="library-view" onClick={() => onOpen(job)}>
                  <span className="visually-hidden">View </span>
                  <div className="thumb">
                    <Thumbnail job={job} />
                  </div>
                  <strong>{label}</strong>
                  <small>
                    {isPending(job)
                      ? 'Generating…'
                      : job.state === 'failed'
                        ? 'Failed'
                        : modelLabel(job.settings.model)}
                  </small>
                </button>
                <div className="library-actions">
                  {job.state === 'ready' && (
                    <>
                      <IconButton
                        icon={Heart}
                        active={job.favorite}
                        label={job.favorite ? 'Remove favorite' : 'Add favorite'}
                        onClick={() => onFavorite(job)}
                      />
                      <DownloadButton job={job} />
                    </>
                  )}
                  <IconButton icon={Trash2} label="Delete" onClick={() => onDelete(job)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {more && (
        <button className="secondary more" disabled={loading} onClick={onMore}>
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </main>
  );
}

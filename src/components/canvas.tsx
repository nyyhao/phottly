import Image from 'next/image';
import { useState } from 'react';
import {
  ArrowUpRight,
  Blend,
  Clapperboard,
  Expand,
  Heart,
  Info,
  Copy,
  Check,
  ImagePlus,
  Maximize,
  Minus,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
  TriangleAlert,
  X,
} from './icons';
import { fileUrl, isPending, modes, type Job, type Mode } from '@/lib/studio';
import { automaticRatio, modelLabel, providers } from '@/lib/catalog';
import { IconButton, LocalPhoto, Modal, Spinner } from './primitives';
import { DownloadButton, Thumbnail } from './library';
import { MoshCanvasHeading } from './mosh/brand';
import { useTheme } from './theme';

function Output({ job }: { job: Job }) {
  if (job.mime === 'video/mp4')
    return (
      <video
        key={job.id}
        aria-label="Generated video"
        src={fileUrl(job.id)}
        controls
        playsInline
        preload="metadata"
      />
    );
  return (
    <Image
      unoptimized
      key={job.id}
      src={fileUrl(job.id)}
      alt={job.settings.prompt || 'Generated image'}
      fill
      draggable={false}
      priority
    />
  );
}

function Details({ job, onClose }: { job: Job; onClose: () => void }) {
  const [copy, setCopy] = useState<'ready' | 'copied' | 'select'>('ready');
  const { provider, model, mode, prompt, ratio, seconds, resolution, strength } = job.settings;
  const auto = job.referenceCount > 0 && automaticRatio(provider, model);
  const fields = [
    ['Mode', modes[mode].label],
    ['Provider', providers[provider].name],
    ['Model', modelLabel(model)],
    ['Requested size', (auto ? 'Auto' : ratio) + ' · ' + resolution],
    ...(mode === 'video' ? [['Duration', seconds + ' seconds']] : []),
    ...(mode === 'remix' ? [['Variation', strength]] : []),
    ...(job.referenceCount ? [['References', String(job.referenceCount)]] : []),
    ['Created', new Date(job.createdAt).toLocaleString()],
  ];
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopy('copied');
    } catch {
      setCopy('select');
    }
  }
  return (
    <Modal title="Generation details" onClose={onClose}>
      <dl className="metadata">
        {fields.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {prompt && (
        <>
          <div className="label-row">
            <h3 className="label">Prompt</h3>
            <button className="text-link" onClick={copyPrompt}>
              {copy === 'copied' ? (
                <>
                  <Check size={14} />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={14} />
                  Copy prompt
                </>
              )}
            </button>
          </div>
          <p className="saved-prompt">{prompt}</p>
          {copy === 'select' && (
            <p className="hint" role="status">
              Select the prompt above to copy it.
            </p>
          )}
        </>
      )}
    </Modal>
  );
}

function Lightbox({ job, onClose }: { job: Job; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  return (
    <Modal title={modelLabel(job.settings.model)} onClose={onClose} className="lightbox">
      <div className="zoom-viewport">
        <div className="zoom-content" style={{ width: zoom * 100 + '%', height: zoom * 100 + '%' }}>
          <Output job={job} />
        </div>
      </div>
      <div className="zoom-tools">
        {job.mime !== 'video/mp4' && (
          <>
            <IconButton
              icon={Minus}
              label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom(zoom - 0.5)}
            />
            <span>{Math.round(zoom * 100)}%</span>
            <IconButton
              icon={Plus}
              label="Zoom in"
              disabled={zoom >= 4}
              onClick={() => setZoom(zoom + 0.5)}
            />
            <IconButton icon={Maximize} label="Fit to window" onClick={() => setZoom(1)} />
          </>
        )}
        <DownloadButton job={job} />
      </div>
    </Modal>
  );
}

function EmptyCanvas({ upload, mode }: { upload: () => void; mode: Mode }) {
  const video = mode === 'video';
  const { theme } = useTheme();
  return (
    <div className="empty-canvas">
      {theme === 'mosh' ? (
        <MoshCanvasHeading />
      ) : (
        <>
          <div className="iris">
            <Image src="/iris.webp" unoptimized priority alt="" width={300} height={300} />
          </div>
          <h2>Your canvas is ready</h2>
        </>
      )}
      <p>
        {video
          ? 'Describe a video or add a starting frame.'
          : mode === 'free'
            ? 'Write a prompt or drop an image here.'
            : mode === 'photoshoot'
              ? 'Add a subject to start a new photoshoot.'
              : mode === 'selfies'
                ? 'Add a photo of yourself to begin.'
                : 'Choose an image to ' + modes[mode].label.toLowerCase() + '.'}
      </p>
      <button className="secondary" onClick={upload}>
        <ImagePlus size={16} /> {video ? 'Add first frame' : 'Upload image'}
      </button>
    </div>
  );
}

export function Canvas({
  job,
  jobs,
  files,
  mode,
  upload,
  select,
  favorite,
  remove,
  reuse,
  derive,
  needKey,
  connect,
  openLibrary,
  submitting,
}: {
  job?: Job;
  jobs: Job[];
  files: File[];
  mode: Mode;
  upload: () => void;
  select: (id: string | null) => void;
  favorite: (job: Job) => void;
  remove: (job: Job) => void;
  reuse: (job: Job) => void;
  derive: (job: Job, mode: Mode) => void;
  needKey: boolean;
  connect: () => void;
  openLibrary: () => void;
  submitting: boolean;
}) {
  const [full, expand] = useState(false);
  const [details, inspect] = useState(false);
  const items = jobs.slice(0, 8);
  const showPhotos = !job && !submitting && files.length > 0;
  const ready = job?.state === 'ready';
  return (
    <section className={`canvas${job || submitting ? ' has-work' : ''}`} aria-label="Canvas">
      {showPhotos && (
        <div className="canvas-bar">
          <div className="result-label">
            <strong>{modes[mode].reference}</strong>
            <span>Local preview</span>
          </div>
        </div>
      )}
      {job && (
        <div className="canvas-bar">
          <div className="result-label">
            <strong>{modes[job.settings.mode].label}</strong>
            <span>
              {modelLabel(job.settings.model)} · {providers[job.settings.provider].name}
            </span>
          </div>
          <div className="result-tools">
            {ready && (
              <>
                <IconButton
                  icon={Heart}
                  label={job.favorite ? 'Remove favorite' : 'Add favorite'}
                  active={job.favorite}
                  onClick={() => favorite(job)}
                />
                <DownloadButton job={job} />
                <IconButton icon={Expand} label="Full screen" onClick={() => expand(true)} />
              </>
            )}
            <IconButton icon={Info} label="Generation details" onClick={() => inspect(true)} />
            <IconButton icon={Trash2} label="Delete" onClick={() => remove(job)} />
            <IconButton icon={X} label="Clear canvas" onClick={() => select(null)} />
          </div>
        </div>
      )}
      {job && details && <Details job={job} onClose={() => inspect(false)} />}
      <div className="canvas-stage">
        {job ? (
          ready ? (
            <div className="output">
              <Output job={job} />
            </div>
          ) : (
            <div className="job-state" role="status">
              {isPending(job) ? (
                <>
                  {needKey ? (
                    <>
                      <h2>Reconnect {providers[job.settings.provider].name}</h2>
                      <p>Add your key to resume checking this job.</p>
                      <button className="secondary" onClick={connect}>
                        Add key
                      </button>
                    </>
                  ) : (
                    <>
                      <Spinner />
                      <h2>{job.state === 'submitting' ? 'Sending request…' : 'Generating…'}</h2>
                      <p>You can keep working while this runs.</p>
                    </>
                  )}
                </>
              ) : (
                <>
                  <TriangleAlert size={24} />
                  <h2>Generation failed</h2>
                  <p>{job.error}</p>
                  <button className="secondary" onClick={() => reuse(job)}>
                    <RotateCcw size={15} />
                    Load settings
                  </button>
                </>
              )}
            </div>
          )
        ) : submitting ? (
          <div className="job-state" role="status">
            <Spinner />
            <h2>Submitting…</h2>
          </div>
        ) : showPhotos ? (
          <div className={`reference-view${files.length === 1 ? ' single' : ''}`}>
            {files.map((file, i) => (
              <div key={i}>
                <LocalPhoto file={file} alt={`Source preview ${i + 1}`} />
              </div>
            ))}
          </div>
        ) : (
          <EmptyCanvas upload={upload} mode={mode} />
        )}
      </div>
      {job && ready && (
        <>
          <div className="reuse-tools">
            <button onClick={() => reuse(job)}>
              <RotateCcw size={15} />
              Reuse settings
            </button>
            {job.settings.mode !== 'video' && (
              <>
                <button onClick={() => derive(job, 'edit')}>
                  <PenLine size={15} />
                  Edit
                </button>
                <button onClick={() => derive(job, 'remix')}>
                  <Blend size={15} />
                  Remix
                </button>
                <button onClick={() => derive(job, 'video')}>
                  <Clapperboard size={15} />
                  Animate
                </button>
              </>
            )}
          </div>
          {full && <Lightbox job={job} onClose={() => expand(false)} />}
        </>
      )}
      {items.length > 0 && (
        <div className="filmstrip">
          <div className="strip-label">
            <span>Recent</span>
            <button onClick={openLibrary}>
              View library <ArrowUpRight size={13} />
            </button>
          </div>
          <div className="strip-items">
            {items.map((item) => (
              <button
                key={item.id}
                className="thumb"
                aria-label={`View ${item.settings.prompt || modes[item.settings.mode].label}`}
                aria-pressed={item.id === job?.id}
                onClick={() => select(item.id)}
              >
                <Thumbnail job={item} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

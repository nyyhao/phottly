import { useState, type RefObject } from 'react';
import {
  Aperture,
  Blend,
  ChevronDown,
  Clapperboard,
  Crop,
  ImagePlus,
  Maximize2,
  PenLine,
  Plus,
  RotateCcw,
  ScanFace,
  Sparkles,
  WandSparkles,
  X,
  type StudioIcon,
} from './icons';
import { promptCapacity } from '@/lib/prompts';
import { automaticRatio, durationsFor, providers, type Provider, type Ratio } from '@/lib/catalog';
import {
  countsFor,
  findModel,
  imageTypes,
  modeIds,
  modes,
  referenceLimit,
  requiredPhoto,
  requiredPrompt,
  strengths,
  type Mode,
  type Settings,
} from '@/lib/studio';
import { Control, IconButton, LocalPhoto, Modal, Spinner } from './primitives';
import { ModelMark } from './connections';

const icons: Record<Mode, StudioIcon> = {
  free: WandSparkles,
  selfies: ScanFace,
  photoshoot: Aperture,
  video: Clapperboard,
  edit: PenLine,
  remix: Blend,
};

function Thumbnail({ file, remove, index }: { file: File; remove: () => void; index: number }) {
  return (
    <div className="reference">
      <LocalPhoto file={file} alt={`Reference ${index + 1}`} />
      <IconButton label={`Remove image ${index + 1}`} icon={X} onClick={remove} />
    </div>
  );
}

export function RatioIcon({ ratio }: { ratio: Ratio }) {
  const [w = 1, h = 1] = ratio.split(':').map(Number);
  return (
    <span className="ratio-icon">
      <i style={{ width: (16 * w) / Math.max(w, h), height: (16 * h) / Math.max(w, h) }} />
    </span>
  );
}

export function Composer({
  settings,
  update,
  files,
  add,
  remove,
  upload,
  showModels,
  connect,
  connected,
  credits,
  balance,
  resolutions,
  moderation,
  submit,
  working,
  reset,
  error,
  textarea,
}: {
  settings: Settings;
  update: (next: Partial<Settings>) => void;
  files: File[];
  add: (files: File[]) => void;
  remove: (index: number) => void;
  upload: RefObject<HTMLInputElement | null>;
  showModels: () => void;
  connect: (id: Provider) => void;
  connected: boolean;
  credits?: number;
  balance?: number;
  resolutions?: readonly string[];
  moderation: boolean;
  submit: () => void;
  working: boolean;
  reset: () => void;
  error: string;
  textarea: RefObject<HTMLTextAreaElement | null>;
}) {
  const [expanded, expand] = useState(false);
  const { mode, provider, prompt, ratio, count, resolution, seconds, strength } = settings;
  const model = findModel(settings)!;
  const limit = referenceLimit(model, mode);
  const config = modes[mode];
  const video = mode === 'video';
  const auto = files.length > 0 && automaticRatio(provider, model.id);
  const durations = durationsFor(model, resolution);
  const shortcut =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ ↵' : 'Ctrl ↵';
  const caption = video ? 'Generate video' : count > 1 ? `Generate ${count} images` : 'Generate image';
  const capacity = promptCapacity(settings, model.promptLimit);
  const promptBox = {
    value: prompt,
    placeholder: config.hint,
    maxLength: capacity,
    onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => update({ prompt: event.target.value }),
  };
  return (
    <aside className="composer" data-mode={mode} aria-label="Generation controls">
      <div className="fields">
        <section>
          <div className="label-row">
            <h2 className="label">Mode</h2>
            <button type="button" className="reset" onClick={reset}>
              <RotateCcw size={13} />
              Reset
            </button>
          </div>
          <div className="modes" role="group" aria-label="Mode">
            {modeIds.map((key) => {
              const Icon = icons[key];
              return (
                <button
                  key={key}
                  aria-pressed={mode === key}
                  onClick={() => {
                    if (mode !== key) update({ mode: key });
                  }}
                >
                  <Icon size={20} strokeWidth={1.75} />
                  {modes[key].label}
                </button>
              );
            })}
          </div>
        </section>
        <section>
          <div className="label-row">
            <label htmlFor="prompt" className="label">
              Prompt
            </label>
            {!requiredPrompt(mode) && <span>Optional</span>}
          </div>
          <div className="prompt-box">
            <textarea {...promptBox} ref={textarea} id="prompt" rows={3} />
            <div className="prompt-tools">
              <span>
                {prompt.length.toLocaleString('en-US')} / {capacity.toLocaleString('en-US')}
              </span>
              <IconButton label="Expand prompt" icon={Maximize2} onClick={() => expand(true)} />
            </div>
          </div>
        </section>
        <section>
          <div className="label-row">
            <h2 className="label">{config.reference}</h2>
            <span>
              {files.length ? `${files.length} / ${limit}` : requiredPhoto(mode) ? 'Required' : 'Optional'}
            </span>
          </div>
          <input
            ref={upload}
            type="file"
            aria-label="Upload reference images"
            accept={imageTypes.join(',')}
            multiple={limit > 1}
            hidden
            onChange={(e) => {
              add(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
          {files.length ? (
            <div className="references">
              {files.map((file, i) => (
                <Thumbnail key={i} file={file} index={i} remove={() => remove(i)} />
              ))}
              {files.length < limit && (
                <button
                  type="button"
                  className="add-more"
                  aria-label="Add another reference"
                  onClick={() => upload.current?.click()}
                >
                  <Plus size={19} />
                </button>
              )}
            </div>
          ) : (
            <button className="upload" onClick={() => upload.current?.click()}>
              <ImagePlus size={18} />
              <span>
                <b>Upload</b> or drop {limit === 1 ? 'an image' : 'images'}
              </span>
            </button>
          )}
          {files.length > limit && <p className="error">Remove extra references to use this model.</p>}
        </section>
        {mode === 'remix' && (
          <section>
            <h2 className="label">Variation</h2>
            <div className="choices" role="group" aria-label="Variation">
              {strengths.map((value) => (
                <button
                  key={value}
                  aria-pressed={strength === value}
                  onClick={() => update({ strength: value })}
                >
                  {value}
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="model-field">
          <div className="label-row">
            <h2 className="label">Model</h2>
            {credits !== undefined ? (
              <span className="cost" aria-live="polite">
                {connected && credits
                  ? credits.toLocaleString() + (credits === 1 ? ' credit' : ' credits') + ' total'
                  : 'Unavailable'}
              </span>
            ) : connected ? (
              <span>Provider rates apply</span>
            ) : (
              <button className="text-link" onClick={() => connect(provider)}>
                Add key
              </button>
            )}
          </div>
          <button className="model-button" onClick={showModels} aria-haspopup="dialog">
            <ModelMark id={model.id} />
            <strong>
              {credits !== undefined && (!connected || !credits) ? 'Choose an available model' : model.label}
            </strong>
            {(credits === undefined || connected) && <span>{providers[provider].name}</span>}
            <ChevronDown size={16} />
          </button>
        </section>
        <div className="split">
          <Control
            label="Aspect ratio"
            value={ratio}
            disabled={auto}
            format={(value) => (auto ? 'Auto' : value)}
            options={model.ratios}
            onChange={(value) => update({ ratio: value })}
            icon={auto ? <Crop size={16} /> : <RatioIcon ratio={ratio} />}
          />
          <Control
            label="Resolution"
            value={resolution}
            options={resolutions ?? model.resolutions}
            onChange={(value) => update({ resolution: value })}
            icon={<Crop size={16} />}
          />
        </div>
        {video ? (
          <div className="duration">
            <Control
              label="Duration"
              value={String(seconds)}
              options={durations.map(String)}
              onChange={(value) => update({ seconds: Number(value) })}
              format={(value) => value + ' seconds'}
            />
          </div>
        ) : (
          <section className="output-count">
            <h2 className="label">Images</h2>
            <div className="choices" role="group" aria-label="Number of images">
              {countsFor(mode).map((n) => (
                <button type="button" key={n} aria-pressed={n === count} onClick={() => update({ count: n })}>
                  {n}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      <div className="submit-zone">
        {moderation && (
          <p className="hint">
            The operator’s content check receives your prompt and photos before generation.
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary submit" type="button" disabled={working} onClick={submit}>
          {working ? (
            <>
              <Spinner />
              Submitting…
            </>
          ) : (
            <>
              <Sparkles size={18} />
              {credits === undefined
                ? caption
                : !credits || !connected
                  ? 'Model unavailable'
                  : (balance ?? 0) < credits
                    ? 'Get credits'
                    : caption}
              <kbd aria-hidden="true">{shortcut}</kbd>
            </>
          )}
        </button>
      </div>
      {expanded && (
        <Modal title="Prompt" onClose={() => expand(false)}>
          <textarea className="input expanded" {...promptBox} aria-label="Expanded prompt" rows={9} />
          <button className="primary" onClick={() => expand(false)}>
            Done
          </button>
        </Modal>
      )}
    </aside>
  );
}

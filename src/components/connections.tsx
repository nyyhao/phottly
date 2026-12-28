import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleCheck,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  Search,
  Server,
  ShieldCheck,
} from './icons';
import { providerIds, providers, type Provider } from '@/lib/catalog';
import { availableModels, outputKind, type Settings, type Session } from '@/lib/studio';
import { unitCost, type Rates } from '@phottly/saas/shared';
import type { TabKeys } from '@/lib/client';
import { Control, IconButton, Modal } from './primitives';

export function Connections({
  initial,
  session,
  keys,
  change,
  onClose,
}: {
  initial?: Provider;
  session: Session;
  keys: TabKeys;
  change: (id: Provider, key?: string) => void;
  onClose: () => void;
}) {
  const [selected, select] = useState(initial);
  const [visible, show] = useState(false);
  const [error, setError] = useState('');
  function choose(id?: Provider) {
    select(id);
    show(false);
    setError('');
  }
  const current = selected ? providers[selected] : null;
  const fromServer = selected && session.connected.includes(selected);
  return (
    <Modal title={current ? current.name : 'Connections'} onClose={onClose}>
      {selected && current ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = String(new FormData(e.currentTarget).get('key') ?? '').trim();
            if (!/^[!-~]{1,2048}$/.test(value)) {
              setError('Enter a key without spaces.');
              return;
            }
            change(selected, value);
            onClose();
          }}
        >
          <button className="back-link" type="button" onClick={() => choose()}>
            ← All providers
          </button>
          {fromServer && (
            <p className="message">
              <Server size={17} /> A server key is configured. A tab key takes priority for new jobs.
            </p>
          )}
          <p className="body-copy">
            Use your own API key. The studio sends it through this server to {current.name} and keeps it in
            memory for this tab only.
          </p>
          <label className="field">
            <span className="label">{keys[selected] ? 'Replace tab key' : 'API key'}</span>
            <span className="key-entry">
              <input
                name="key"
                className="input"
                type={visible ? 'text' : 'password'}
                placeholder={current.key}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                maxLength={2048}
              />
              <IconButton
                label={visible ? 'Hide key' : 'Show key'}
                icon={visible ? EyeOff : Eye}
                onClick={() => show(!visible)}
              />
            </span>
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="key-actions">
            <a className="text-link" href={current.url} target="_blank" rel="noreferrer">
              Visit {current.name}
              <ArrowUpRight size={14} />
            </a>
            {keys[selected] && (
              <button
                type="button"
                className="danger-text"
                onClick={() => {
                  change(selected);
                  choose();
                }}
              >
                Remove tab key
              </button>
            )}
          </div>
          <p className="fine">
            <LockKeyhole size={15} />
            Refreshing clears tab keys. Reconnect to check pending jobs. Provider charges apply when you
            generate.
          </p>
          <button className="primary" type="submit">
            <KeyRound size={17} /> Use key for this tab
          </button>
        </form>
      ) : (
        <>
          <p className="body-copy">
            Add a key for this tab, or set one on the server. You choose which provider receives each request.
          </p>
          <div className="connection-list">
            {providerIds.map((id) => {
              const state = keys[id] ? 'Tab key' : session.connected.includes(id) ? 'Server key' : 'Add key';
              return (
                <button key={id} onClick={() => choose(id)}>
                  <span>{providers[id].name}</span>
                  <span className={state === 'Add key' ? '' : 'connected'}>
                    {state !== 'Add key' && <CircleCheck size={14} />}
                    {state}
                    <ChevronRight size={15} />
                  </span>
                </button>
              );
            })}
          </div>
          <p className="fine">
            <ShieldCheck size={16} />
            {session.moderation
              ? 'The operator’s content check reviews inputs before generation.'
              : 'Requests follow the selected provider’s content and data policies.'}
          </p>
        </>
      )}
    </Modal>
  );
}

export function ModelMark({ id }: { id: string }) {
  const family =
    id.startsWith('nano') || id.startsWith('veo') || id.startsWith('gemini')
      ? 'gemini'
      : id.startsWith('gpt')
        ? 'openai'
        : id.split(/[-.]/)[0];
  return (
    <span className={`model-mark ${family}`} aria-hidden="true">
      <i />
    </span>
  );
}

export function ModelPicker({
  settings,
  connected,
  rates,
  onPick,
  onClose,
}: {
  settings: Settings;
  connected: Provider[];
  rates?: Rates;
  onPick: (provider: Provider, model: string) => void;
  onClose: () => void;
}) {
  const [query, search] = useState('');
  const kind = outputKind(settings.mode);
  const choices = providerIds.filter(
    (id) => (!rates || connected.includes(id)) && availableModels(id, kind, rates).length > 0,
  );
  const [selected, select] = useState(settings.provider);
  const provider = choices.includes(selected) ? selected : choices[0];
  if (!provider)
    return (
      <Modal title="Models unavailable" onClose={onClose}>
        <p className="body-copy">The studio operator hasn’t enabled any {kind} models.</p>
      </Modal>
    );
  const term = query.trim().toLowerCase();
  const matches = (id: Provider) =>
    availableModels(id, kind, rates)
      .filter((model) => model.label.toLowerCase().includes(term))
      .map((model) => ({ model, via: id }));
  const models = matches(provider);
  const alternatives = term ? choices.filter((id) => id !== provider).flatMap(matches) : [];
  return (
    <Modal
      title={kind === 'video' ? 'Video model' : 'Image model'}
      onClose={onClose}
      className="model-picker"
    >
      <Control
        label="Provider"
        options={choices}
        value={provider}
        onChange={(id) => {
          select(id);
          search('');
        }}
        format={(id) => providers[id].name + (!rates && connected.includes(id) ? ' · Key set' : '')}
      />
      <label className="search">
        <Search size={16} />
        <input
          aria-label="Search models"
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Search across providers"
        />
      </label>
      <div className="model-choices">
        {[...models, ...alternatives].map(({ model: m, via }) => {
          const chosen = settings.provider === via && settings.model === m.id;
          const costs = rates
            ? m.resolutions.map((resolution) =>
                unitCost(rates, {
                  provider: via,
                  model: m.id,
                  resolution,
                  seconds: kind === 'video' ? 1 : 0,
                }),
              )
            : null;
          return (
            <button key={via + '-' + m.id} aria-pressed={chosen} onClick={() => onPick(via, m.id)}>
              <ModelMark id={m.id} />
              <span>
                <strong>{m.label}</strong>
                <small>
                  {term && providers[via].name + ' · '}
                  {m.resolutions.join(' · ')}
                  {m.kind === 'video'
                    ? ` · ${m.durations.at(-1)}s max`
                    : ` · ${m.maxReferences} ref${m.maxReferences === 1 ? '' : 's'}`}
                  {costs &&
                    ' · ' +
                      (Math.min(...costs) !== Math.max(...costs) ? 'from ' : '') +
                      Math.min(...costs) +
                      (Math.min(...costs) === 1 ? ' credit' : ' credits') +
                      (kind === 'video' ? '/s' : '/image')}
                </small>
              </span>
              {chosen && <Check size={17} />}
            </button>
          );
        })}
        {!models.length && !alternatives.length && (
          <p className="body-copy">No matches. Try a different provider or model name.</p>
        )}
      </div>
    </Modal>
  );
}

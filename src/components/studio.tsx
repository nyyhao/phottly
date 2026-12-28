'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Cable,
  CircleHelp,
  ImagePlus,
  LayoutGrid,
  LockKeyhole,
  Moon,
  MoreHorizontal,
  PanelsTopLeft,
  Sun,
  X,
} from 'lucide-react';
import { providerIds, providers, supportsKind, type Provider } from '@/lib/catalog';
import { ApiError, createBatch, getSession, lock, message, type TabKeys } from '@/lib/client';
import {
  fileUrl,
  findModel,
  fitSettings,
  imageTypes,
  isPending,
  maxBatchBytes,
  maxUploadBytes,
  modes,
  outputKind,
  problem,
  referenceLimit,
  settingsSchema,
  type Job,
  type Mode,
  type Session,
  type Settings,
} from '@/lib/studio';
import { Canvas } from './canvas';
import { Composer } from './composer';
import { Connections, ModelPicker } from './connections';
import { Gate } from './gate';
import { ImageLibrary } from './library';
import { IconButton, Logo, Modal, Spinner } from './primitives';
import { useLibrary } from './use-library';

type Dialog = 'connections' | 'model' | 'help' | 'delete' | 'reset' | null;
type View = 'studio' | 'library';

function preferences(connected: Provider[]) {
  try {
    const raw = JSON.parse(localStorage.getItem('phottly.controls') || 'null');
    const saved = settingsSchema.safeParse({ ...raw, prompt: '' });
    if (saved.success) return fitSettings(saved.data, connected);
  } catch {
    /* Storage can be disabled. */
  }
  return fitSettings({}, connected);
}

function Header({
  view,
  change,
  settings,
  help,
  dark,
  theme,
  logout,
  connected,
}: {
  view: View;
  change: (view: View) => void;
  settings: () => void;
  help: () => void;
  dark: boolean;
  theme: () => void;
  logout?: () => void;
  connected: boolean;
}) {
  const [menu, showMenu] = useState(false);
  return (
    <header className="topbar">
      <Logo />
      <nav aria-label="Workspace">
        <button aria-pressed={view === 'studio'} onClick={() => change('studio')}>
          <PanelsTopLeft size={16} />
          Studio
        </button>
        <button aria-pressed={view === 'library'} onClick={() => change('library')}>
          <LayoutGrid size={16} />
          Library
        </button>
      </nav>
      <div className="utilities">
        <IconButton icon={CircleHelp} label="Help" onClick={help} />
        <IconButton
          icon={dark ? Sun : Moon}
          label={dark ? 'Use light theme' : 'Use dark theme'}
          onClick={theme}
        />
        <span className="divider" />
        <button className="secondary connections" aria-label="Connections" onClick={settings}>
          <Cable size={17} />
          <span>Connections</span>
          {connected && <i aria-label="Key set" />}
        </button>
        {logout && <IconButton icon={LockKeyhole} label="Lock studio" onClick={logout} />}
        <button
          className="icon-btn mobile-utilities"
          aria-label="Studio options"
          onClick={() => showMenu(true)}
        >
          <MoreHorizontal size={19} />
        </button>
      </div>
      {menu && (
        <Modal title="Studio options" onClose={() => showMenu(false)}>
          <div className="connection-list">
            <button
              onClick={() => {
                theme();
                showMenu(false);
              }}
            >
              {dark ? 'Use light theme' : 'Use dark theme'}
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              onClick={() => {
                showMenu(false);
                help();
              }}
            >
              Help
              <CircleHelp size={18} />
            </button>
            {logout && (
              <button
                onClick={() => {
                  showMenu(false);
                  logout();
                }}
              >
                Lock studio
                <LockKeyhole size={18} />
              </button>
            )}
          </div>
        </Modal>
      )}
    </header>
  );
}

export function Studio() {
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    setError('');
    setSession(undefined);
    getSession()
      .then(setSession)
      .catch((err) => setError(message(err)));
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  if (!session && !error)
    return (
      <div className="loading" role="status" aria-label="Opening studio">
        <Spinner />
      </div>
    );
  if (!session || session.access !== 'open')
    return <Gate setup={session?.access === 'setup'} error={error} onReload={reload} />;
  return <Workspace session={session} reload={reload} />;
}

function Workspace({ session, reload }: { session: Session; reload: () => void }) {
  const [keys, setKeys] = useState<TabKeys>({});
  const connected = providerIds.filter((id) => session.connected.includes(id) || keys[id]);
  const [settings, setSettings] = useState(() => preferences(connected));
  const [files, setFiles] = useState<File[]>([]);
  const [view, setView] = useState<View>('studio');
  const [dialog, open] = useState<Dialog>(null);
  const [keyProvider, setKeyProvider] = useState<Provider>();
  const [deleting, setDeleting] = useState<Job>();
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('phottly.theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(false);
  const [working, setWorking] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const submitting = useRef(false);
  const notice = useCallback((text: string) => setToast(text), []);
  const library = useLibrary(keys, notice, reload);
  const { job, jobs, select } = library;
  const close = () => open(null);
  const hasKey = connected.includes(settings.provider);
  const needKey = job?.state === 'running' && job.keySource === 'tab' && !keys[job.settings.provider];

  useEffect(() => {
    try {
      localStorage.setItem('phottly.theme', dark ? 'dark' : 'light');
      localStorage.setItem('phottly.controls', JSON.stringify({ ...settings, prompt: '' }));
    } catch {
      /* Preferences are optional. */
    }
  }, [dark, settings]);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(''), 4800);
    return () => clearTimeout(timeout);
  }, [toast]);

  function update(patch: Partial<Settings>) {
    setError('');
    const next = { ...settings, ...patch };
    if (patch.mode && patch.mode !== settings.mode) {
      const compatible = supportsKind(settings.provider, outputKind(patch.mode));
      setSettings(
        fitSettings(
          {
            ...next,
            provider: compatible ? settings.provider : undefined,
            ratio: undefined,
            count: patch.mode === 'photoshoot' ? 3 : 1,
            seconds: 0,
          },
          connected,
        ),
      );
    } else setSettings(fitSettings(next, connected));
  }
  function changeView(next: View) {
    setPreview(false);
    setView(next);
    setDragging(false);
    setToast('');
    if (next === 'library') void library.load();
  }
  function connect(id?: Provider) {
    setKeyProvider(id);
    open('connections');
  }
  function changeKey(id: Provider, key?: string) {
    setKeys((old) => ({ ...old, [id]: key }));
    if (key && supportsKind(id, outputKind(settings.mode))) update({ provider: id });
    notice(key ? `${providers[id].name} key added for this tab.` : 'Tab key removed.');
  }
  function add(incoming: File[]) {
    if (!incoming.length) return;
    const combined = [...files, ...incoming];
    const max = referenceLimit(findModel(settings)!, settings.mode);
    if (combined.length > max) {
      setError(`This mode takes up to ${max} image${max === 1 ? '' : 's'}.`);
      return;
    }
    if (incoming.some((f) => !imageTypes.includes(f.type) || f.size > maxUploadBytes || !f.size)) {
      setError('Choose a JPG, PNG or WebP under 10 MB.');
      return;
    }
    if (combined.reduce((bytes, f) => bytes + f.size, 0) > maxBatchBytes) {
      setError('Keep uploads under 24 MB total.');
      return;
    }
    setError('');
    setFiles(combined);
    select(null);
    setPreview(false);
  }
  function reset() {
    setFiles([]);
    setError('');
    select(null);
    setPreview(false);
    close();
    setSettings(fitSettings({ provider: settings.provider }, connected));
  }
  function reuse(item: Job) {
    setSettings(item.settings);
    setFiles([]);
    setError('');
    changeView('studio');
    notice(
      item.referenceCount ? 'Settings restored. Add your reference images again.' : 'Settings restored.',
    );
  }
  async function derive(item: Job, mode: Mode) {
    try {
      const response = await fetch(fileUrl(item.id) + '?reference', { cache: 'no-store', redirect: 'error' });
      if (response.status === 401) {
        reload();
        return;
      }
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const target = fitSettings(
        { mode, model: item.settings.model, provider: item.settings.provider, ratio: item.settings.ratio },
        connected,
      );
      setSettings(target);
      setFiles([new File([blob], 'reference', { type: blob.type })]);
      setError('');
      changeView('studio');
      select(null);
      notice(`Ready for ${modes[mode].label.toLowerCase()}.`);
      requestAnimationFrame(() => textarea.current?.focus());
    } catch {
      notice('Could not load the source image. Check the library.');
    }
  }
  function confirmDelete(item: Job) {
    setDeleting(item);
    open('delete');
  }
  async function submit() {
    if (submitting.current) return;
    const issue = problem(settings, files.length);
    if (issue) {
      setError(issue);
      if (!settings.prompt) textarea.current?.focus();
      return;
    }
    if (!hasKey) {
      connect(settings.provider);
      return;
    }
    submitting.current = true;
    setError('');
    setToast('');
    setWorking(true);
    select(null);
    setPreview(true);
    try {
      const result = await createBatch(settings, files, keys[settings.provider]);
      library.merge(result.jobs);
      select(result.jobs[0]?.id ?? null);
      setPreview(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        reload();
        return;
      }
      setPreview(false);
      setError(message(err));
      void library.load();
    } finally {
      setWorking(false);
      submitting.current = false;
    }
  }
  useEffect(() => {
    if (dialog || view !== 'studio') return;
    const keydown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.repeat && !e.isComposing) {
        e.preventDefault();
        void submit();
      }
    };
    const paste = (e: ClipboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const images = Array.from(e.clipboardData?.files ?? []);
      if (images.length) {
        e.preventDefault();
        add(images);
      }
    };
    window.addEventListener('keydown', keydown);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('paste', paste);
    };
  });

  useEffect(() => {
    if (!session.password) return;
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('phottly-session');
    if (channel) channel.onmessage = reload;
    const check = () => {
      if (document.hidden) return;
      getSession()
        .then((state) => {
          if (state.access !== 'open') reload();
        })
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      channel?.close();
    };
  }, [reload, session.password]);

  async function signOut() {
    try {
      await lock();
      reload();
      if (typeof BroadcastChannel !== 'undefined') {
        const channel = new BroadcastChannel('phottly-session');
        channel.postMessage('locked');
        channel.close();
      }
    } catch (err) {
      notice(message(err));
    }
  }
  return (
    <div className="workspace" data-theme={dark ? 'dark' : 'light'}>
      <Header
        view={view}
        change={changeView}
        settings={() => connect()}
        help={() => open('help')}
        dark={dark}
        theme={() => setDark(!dark)}
        logout={session.password ? signOut : undefined}
        connected={connected.length > 0}
      />
      {view === 'library' ? (
        <ImageLibrary
          jobs={jobs}
          more={library.more}
          loading={library.loading}
          loadError={library.loadError}
          onMore={library.loadMore}
          onOpen={(item) => {
            select(item.id);
            setView('studio');
            setPreview(true);
          }}
          onFavorite={library.favorite}
          onDelete={confirmDelete}
          onCreate={() => changeView('studio')}
        />
      ) : (
        <main
          className={`editor${preview && (job || working || files.length) ? ' previewing' : ''}`}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes('Files')) {
              e.preventDefault();
              setDragging(true);
            }
          }}
          onDragLeave={(e) => {
            if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)))
              setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            setPreview(false);
            add(Array.from(e.dataTransfer.files));
          }}
        >
          <h1 className="visually-hidden">Phottly Studio</h1>
          <Composer
            settings={settings}
            update={update}
            files={files}
            add={add}
            remove={(i) => {
              setFiles(files.filter((_, index) => index !== i));
              setError('');
            }}
            upload={upload}
            showModels={() => open('model')}
            connect={connect}
            connected={hasKey}
            moderation={session.moderation}
            submit={submit}
            working={working}
            reset={() => (settings.prompt || files.length ? open('reset') : reset())}
            error={error}
            textarea={textarea}
          />
          {(job || working || files.length > 0) && (
            <button className="mobile-preview" onClick={() => setPreview(!preview)}>
              {preview ? (
                <>
                  <ArrowLeft size={16} /> Back to controls
                </>
              ) : (
                <>
                  View canvas <ArrowLeft size={16} />
                </>
              )}
            </button>
          )}
          <Canvas
            key={job?.id ?? 'empty'}
            job={job}
            jobs={jobs}
            files={files}
            mode={settings.mode}
            upload={() => upload.current?.click()}
            select={(id) => {
              select(id);
              setPreview(!!id);
            }}
            favorite={library.favorite}
            remove={confirmDelete}
            reuse={reuse}
            derive={derive}
            needKey={needKey}
            connect={() => connect(job?.settings.provider)}
            openLibrary={() => changeView('library')}
            submitting={working}
          />
          {dragging && (
            <div className="drop">
              <ImagePlus size={36} />
              Drop to add a reference
            </div>
          )}
        </main>
      )}
      {dialog === 'connections' && (
        <Connections initial={keyProvider} session={session} keys={keys} change={changeKey} onClose={close} />
      )}
      {dialog === 'model' && (
        <ModelPicker
          settings={settings}
          connected={connected}
          onPick={(provider, model) => {
            update({ provider, model });
            close();
          }}
          onClose={close}
        />
      )}
      {dialog === 'help' && (
        <Modal title="Using Phottly" onClose={close}>
          <div className="guide">
            <h3>Connect a provider</h3>
            <p>
              Open Connections to enter a key. Choose a provider and model under Model. Generation can incur
              charges, including in Free mode.
            </p>
            <h3>Start with words or a photo</h3>
            <p>
              Free mode gives you a blank prompt. Use images you have permission to share. Drag, paste or
              upload a JPG, PNG or WebP up to 10 MB.
            </p>
            <h3>Make a series</h3>
            <p>
              Selfies uses your photo. Photoshoot creates several views of one subject. Edit changes specific
              details, and Remix explores a new interpretation.
            </p>
            <h3>Keep your work</h3>
            <p>
              Results and prompts stay in this server’s library. Reopen Studio to check pending jobs. Download
              anything you want to keep before deleting it.
            </p>
            {session.moderation && (
              <p>
                The server operator’s content check receives your prompt and photos before the selected
                provider.
              </p>
            )}
            <a
              className="text-link"
              href="https://github.com/nyyhao/phottly"
              target="_blank"
              rel="noreferrer"
            >
              View documentation on GitHub ↗
            </a>
          </div>
        </Modal>
      )}
      {dialog === 'reset' && (
        <Modal title="Reset the editor?" onClose={close}>
          <p className="body-copy">
            This clears the prompt, references and controls. Your library stays intact.
          </p>
          <div className="confirm-row">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button className="primary" onClick={reset}>
              Reset editor
            </button>
          </div>
        </Modal>
      )}
      {dialog === 'delete' && deleting && (
        <Modal title="Delete from library?" onClose={close}>
          <p className="body-copy">
            {isPending(deleting)
              ? 'This stops local tracking. The provider may still finish the job and charge your account.'
              : 'The studio will permanently remove this item and its prompt.'}
          </p>
          <div className="confirm-row">
            <button className="secondary" onClick={close}>
              Cancel
            </button>
            <button
              className="primary danger"
              onClick={() => {
                void library.remove(deleting);
                close();
              }}
            >
              Delete item
            </button>
          </div>
        </Modal>
      )}
      {toast && (
        <div role="status" className="notice">
          {toast}
          <IconButton icon={X} label="Dismiss" onClick={() => setToast('')} />
        </div>
      )}
    </div>
  );
}

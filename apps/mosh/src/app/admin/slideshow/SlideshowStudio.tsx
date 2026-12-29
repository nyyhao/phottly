'use client';
import { useAiConsent } from '@/providers/AiConsentContext';
import { errorMessage } from '@/lib/errors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, newIdempotencyKey, paths } from '@/features/api';
import {
  adminSlideshowDeckResponse,
  burnSlideshowDeckResponse,
  regenerateSlotResponse,
  startRunResponse,
  type AdminSlideshowDeckResponse,
} from '@/contracts/generation';
import { listPersonasResponse } from '@/contracts/personas';
import { listAdminRunsResponse } from '@/contracts/admin';
import { Alert, AlertDescription, AlertIcon } from '@/components/mosh/alert';
import { Button } from '@/components/mosh/button';
import { Checkbox } from '@/components/mosh/checkbox';
import { CopyButton } from '@/components/mosh/copy-button';
import { EmptyState } from '@/components/mosh/empty-state';
import { Field } from '@/components/mosh/field';
import { Input } from '@/components/mosh/input';
import { MediaTile } from '@/components/mosh/media-tile';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/mosh/select';
import { JobStatusBadge } from '@/components/admin/panel-kit';
type PersonaAsset = {
  id: string;
  name: string | null;
  thumbnailUrl: string | null;
  url: string;
};
type DeckFrame = {
  slideIndex: number;
  text: string;
  subText: string | null;
  role: string;
  shotKind: string;
  url: string | null;
};
type BurnedFrame = {
  slideIndex: number;
  style: string;
  position: string;
  url: string | null;
};
type DeckRow = {
  id: string;
  niche: string;
  lane: string;
  status: 'pending' | 'processing' | 'success' | 'failed';
  topic: string;
  caption: string;
  hashtags: string[];
  textStyle: string;
  textPosition: string;
  seed: Record<string, unknown> | null;
  frames: DeckFrame[];
  burned: BurnedFrame[];
  jobError: string | null;
  failedSlides: {
    slideIndex: number;
    message: string;
  }[];
  slidePrompts: {
    slideIndex: number;
    prompt: string;
  }[];
  costCreditsEstimate: number | null;
  createdAt: string;
};
function v1DeckToRow(
  entry: {
    id: string;
    status: string;
    chargedCredits: number;
    failure: {
      message: string;
    } | null;
  },
  deck: AdminSlideshowDeckResponse,
): DeckRow {
  const status: DeckRow['status'] =
    entry.status === 'completed'
      ? 'success'
      : entry.status === 'queued'
        ? 'pending'
        : entry.status === 'failed' || entry.status === 'cancelled'
          ? 'failed'
          : 'processing';
  const frames: DeckFrame[] = deck.slides.map((slide) => ({
    slideIndex: slide.index,
    text: slide.text ?? '',
    subText: slide.subText,
    role: slide.role ?? '',
    shotKind: slide.shotKind ?? '',
    url: slide.regeneration?.imageUrl ?? slide.imageUrl,
  }));
  const burned: BurnedFrame[] = deck.slides
    .filter((slide) => slide.burnedImageUrl !== null)
    .map((slide) => ({
      slideIndex: slide.index,
      style: deck.deck?.textStyle ?? '',
      position: deck.deck?.textPosition ?? '',
      url: slide.burnedImageUrl,
    }));
  return {
    id: deck.runId,
    niche: deck.deck?.niche ?? '',
    lane: deck.deck?.lane ?? '',
    status,
    topic: deck.deck?.topic ?? 'Slideshow deck',
    caption: deck.deck?.caption ?? '',
    hashtags: deck.deck?.hashtags ?? [],
    textStyle: deck.deck?.textStyle ?? '',
    textPosition: deck.deck?.textPosition ?? '',
    seed: null,
    frames,
    burned,
    jobError: entry.failure?.message ?? null,
    failedSlides: deck.slides
      .filter((s) => s.status === 'failed')
      .map((s) => ({ slideIndex: s.index, message: s.failureCode ?? 'failed' })),
    slidePrompts: deck.slides
      .filter((s) => s.prompt !== null)
      .map((s) => ({ slideIndex: s.index, prompt: s.prompt as string })),
    costCreditsEstimate: entry.chargedCredits,
    createdAt: deck.createdAt,
  };
}
const LANES = ['auto', 'persona_selfie', 'broll_listicle', 'photo_dump', 'mixed'];
const STYLES = ['auto', 'classic_white', 'pill', 'small_lower'];
const POSITIONS = ['auto', 'center', 'upper_third', 'lower_third'];
const MODELS = [
  'nano-banana-2',
  'nano-banana-2-lite',
  'nano-banana-pro',
  'gpt-image-2',
  'seedream-5-pro',
  'gpt-image-2-5-flare',
  'gpt-image-2-5-sunburst',
];
const SLIDE_COUNTS = [4, 5, 6, 7, 8];
const BATCH_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export default function SlideshowStudio() {
  const { ensureConsent } = useAiConsent();
  const [personas, setPersonas] = useState<PersonaAsset[]>([]);
  const [personaId, setPersonaId] = useState<string>('');
  const [topic, setTopic] = useState('');
  const [lane, setLane] = useState('auto');
  const [slideCount, setSlideCount] = useState<'auto' | number>('auto');
  const [textStyle, setTextStyle] = useState('auto');
  const [textPosition, setTextPosition] = useState('auto');
  const [renderModel, setRenderModel] = useState('nano-banana-2');
  const [batchCount, setBatchCount] = useState(1);
  const [autoBurn, setAutoBurn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decks, setDecks] = useState<DeckRow[]>([]);
  const [burnBusy, setBurnBusy] = useState<Record<string, boolean>>({});
  const [regenBusy, setRegenBusy] = useState<Record<string, boolean>>({});
  const [showBurned, setShowBurned] = useState<Record<string, boolean>>({});
  const autoBurnQueue = useRef<Set<string>>(new Set());
  useEffect(() => {
    apiClient
      .request({ method: 'GET', path: paths.personas(), query: { limit: 60 }, response: listPersonasResponse })
      .then((page) => {
        const list: PersonaAsset[] = page.items.map(({ persona }) => ({
          id: persona.id,
          name: persona.name,
          thumbnailUrl: null,
          url: paths.assetContent(persona.thumbnailAssetId ?? persona.anchorAssetId, 'thumbnail'),
        }));
        setPersonas(list);
        if (list.length) setPersonaId((previous) => previous || list[0].id);
      })
      .catch(() => setError('Failed to load avatars'));
  }, []);
  const burnDeck = useCallback(async (deckId: string) => {
    setBurnBusy((b) => ({ ...b, [deckId]: true }));
    try {
      await apiClient.request({
        method: 'POST',
        path: paths.adminSlideshowDeckBurns(deckId),
        body: {},
        response: burnSlideshowDeckResponse,
      });
    } finally {
      setBurnBusy((b) => ({ ...b, [deckId]: false }));
    }
  }, []);
  const refresh = useCallback(async () => {
    try {
      const page = await apiClient.request({
        method: 'GET',
        path: paths.adminRuns(),
        query: { mode: 'slideshow_deck', limit: 40 },
        response: listAdminRunsResponse,
      });
      const rows = (
        await Promise.all(
          page.items.map(async (entry) => {
            try {
              const deck = await apiClient.request({
                method: 'GET',
                path: paths.adminSlideshowDeck(entry.id),
                response: adminSlideshowDeckResponse,
              });
              return v1DeckToRow(entry, deck);
            } catch {
              return null;
            }
          }),
        )
      ).filter((row): row is DeckRow => row !== null);
      setDecks(rows);
      for (const row of rows) {
        if (row.status === 'success' && autoBurnQueue.current.has(row.id) && row.burned.length === 0) {
          autoBurnQueue.current.delete(row.id);
          void burnDeck(row.id).then(() => void refreshRef.current?.());
        }
      }
    } catch {}
  }, [burnDeck]);
  const refreshRef = useRef<typeof refresh | null>(null);
  refreshRef.current = refresh;
  useEffect(() => {
    void refresh();
  }, [refresh]);
  const hasActive = decks.some((d) => d.status === 'pending' || d.status === 'processing');
  useEffect(() => {
    if (!hasActive) return;
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, [hasActive, refresh]);
  const generate = async () => {
    if (!personaId) {
      setError('Pick an avatar first.');
      return;
    }
    if (!topic.trim()) {
      setError('Enter a topic for your slideshow.');
      return;
    }
    if (!(await ensureConsent())) return;
    setBusy(true);
    setError(null);
    try {
      const input: Record<string, unknown> = {
        niche: lane === 'photo_dump' ? 'photo_dump' : 'custom',
        topic: topic.trim(),
      };
      if (lane !== 'auto') input.lane = lane;
      if (textStyle !== 'auto') input.textStyle = textStyle;
      if (textPosition !== 'auto') input.textPosition = textPosition;
      const failures: string[] = [];
      let createdCount = 0;
      for (let i = 0; i < batchCount; i++) {
        try {
          const run = await apiClient.request({
            method: 'POST',
            path: paths.runs(),
            body: {
              mode: 'slideshow_deck',
              surface: 'backoffice',
              subjectPersonaId: personaId,
              outputs: slideCount === 'auto' ? 6 : slideCount,
              model: renderModel,
              input,
            },
            response: startRunResponse,
            idempotencyKey: newIdempotencyKey(),
          });
          createdCount += 1;
          if (autoBurn) autoBurnQueue.current.add(run.runId);
        } catch (error) {
          failures.push(errorMessage(error, 'start failed'));
        }
      }
      if (failures.length) setError(`${failures.length} deck(s) failed: ${failures[0]}`);
      else if (createdCount === 0) setError('No deck was created.');
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const regenSlide = async (deckId: string, slideIndex: number) => {
    const key = `${deckId}:${slideIndex}`;
    setRegenBusy((b) => ({ ...b, [key]: true }));
    try {
      await apiClient.request({
        method: 'POST',
        path: paths.runSlotRegenerations(deckId, slideIndex),
        body: {},
        response: regenerateSlotResponse,
        idempotencyKey: newIdempotencyKey(),
      });
      await refresh();
    } finally {
      setRegenBusy((b) => ({ ...b, [key]: false }));
    }
  };
  return (
    <div className="flex min-h-screen gap-6 p-6 text-mosh-fg">
      <aside className="w-72 shrink-0 space-y-4">
        <div>
          <h1 className="mosh-display text-[22px] text-mosh-fg">Slideshow studio</h1>
          <p className="mt-1 text-[11px] text-mosh-faint">dev-gated · admin only</p>
        </div>

        <div>
          <p className="mosh-kicker mb-1.5 text-[10px] text-mosh-faint">Avatar (persona)</p>
          <div
            className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto rounded-mosh-sm p-2 ring-1 ring-inset ring-mosh-line"
            data-lenis-prevent
          >
            {personas.map((a) => (
              <MediaTile
                key={a.id}
                aspect="3/4"
                radius="sm"
                src={a.thumbnailUrl ?? a.url}
                alt={a.name ?? 'avatar'}
                selectable
                selected={personaId === a.id}
                onSelectedChange={() => setPersonaId(a.id)}
              />
            ))}
            {!personas.length ? <p className="col-span-4 text-[11px] text-mosh-faint">No avatars found.</p> : null}
          </div>
        </div>

        <Field label="Topic">
          <Input
            size="sm"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={300}
            placeholder="What should this series explore?"
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Lane">
            <Select value={lane} onValueChange={setLane}>
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANES.map((l) => (
                  <SelectItem key={l} value={l}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Slides">
            <Select
              value={String(slideCount)}
              onValueChange={(v) => setSlideCount(v === 'auto' ? 'auto' : Number(v))}
            >
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">auto</SelectItem>
                {SLIDE_COUNTS.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Text style">
            <Select value={textStyle} onValueChange={setTextStyle}>
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STYLES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Position">
            <Select value={textPosition} onValueChange={setTextPosition}>
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {POSITIONS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Model">
            <Select value={renderModel} onValueChange={setRenderModel}>
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Batch">
            <Select value={String(batchCount)} onValueChange={(v) => setBatchCount(Number(v))}>
              <SelectTrigger size="sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BATCH_COUNTS.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <label className="flex items-center gap-2 text-[13px] font-semibold text-mosh-fg">
          <Checkbox size="sm" checked={autoBurn} onCheckedChange={(checked) => setAutoBurn(checked === true)} />
          Burn captions on-image when done
        </label>

        <Button block loading={busy} loadingText="Writing decks…" onClick={() => void generate()}>
          {`Generate ${batchCount > 1 ? `${batchCount} decks` : 'deck'}`}
        </Button>

        {error ? (
          <Alert variant="danger">
            <AlertIcon />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </aside>

      <main className="min-w-0 flex-1 space-y-6">
        {!decks.length ? (
          <EmptyState
            variant="dashed"
            size="sm"
            doodle="circle"
            title="No decks yet"
            description="Generate one to see it here."
          />
        ) : null}
        {decks.map((deck) => {
          const burnedMap = new Map(deck.burned.map((b) => [b.slideIndex, b]));
          const showingBurned = showBurned[deck.id] ?? true;
          return (
            <section
              key={deck.id}
              className="rounded-mosh-md bg-mosh-raised p-4 ring-1 ring-inset ring-mosh-raised-line"
            >
              <header className="mb-3 flex flex-wrap items-center gap-2">
                <JobStatusBadge status={deck.status} />
                <h2 className="text-[13.5px] font-extrabold text-mosh-fg">{deck.topic}</h2>
                <span className="text-[11px] text-mosh-faint">
                  {deck.niche} · {deck.lane} · {deck.textStyle}/{deck.textPosition}
                </span>
                {typeof deck.costCreditsEstimate === 'number' ? (
                  <span className="text-[11px] tabular-nums text-mosh-faint">~{deck.costCreditsEstimate}cr</span>
                ) : null}
                <span className="ml-auto flex items-center gap-2">
                  {deck.burned.length > 0 ? (
                    <Button
                      variant="soft"
                      size="xs"
                      onClick={() => setShowBurned((s) => ({ ...s, [deck.id]: !showingBurned }))}
                    >
                      {showingBurned ? 'show clean' : 'show burned'}
                    </Button>
                  ) : null}
                  <Button
                    variant="soft"
                    size="xs"
                    disabled={deck.status !== 'success'}
                    loading={burnBusy[deck.id]}
                    onClick={() => void burnDeck(deck.id).then(() => void refresh())}
                  >
                    {deck.burned.length ? 're-burn' : 'burn text'}
                  </Button>
                  <CopyButton
                    value={() => `${deck.caption}\n\n${deck.hashtags.join(' ')}`}
                    label="copy caption"
                    variant="soft"
                    size="xs"
                  />
                </span>
              </header>

              {deck.jobError ? <p className="mb-2 text-[11px] text-mosh-danger-text">{deck.jobError}</p> : null}

              <div className="mosh-scroll flex gap-3 overflow-x-auto pb-2" data-lenis-prevent>
                {deck.frames.map((frame) => {
                  const burned = burnedMap.get(frame.slideIndex);
                  const src = showingBurned && burned?.url ? burned.url : frame.url;
                  const regenKey = `${deck.id}:${frame.slideIndex}`;
                  const showCssOverlay = !(showingBurned && burned?.url);
                  return (
                    <figure key={frame.slideIndex} className="relative w-40 shrink-0">
                      <MediaTile
                        aspect="9/16"
                        radius="sm"
                        src={src ?? undefined}
                        alt={`Slide ${frame.slideIndex + 1}`}
                        status={src ? 'ready' : deck.status === 'success' ? 'failed' : 'loading'}
                        loadingLabel="Rendering…"
                        failedTitle="Failed"
                        failedMessage="This slide didn't render."
                      />
                      {src && showCssOverlay ? (
                        <figcaption className="pointer-events-none absolute inset-0 flex items-start justify-center p-2 pt-[28%]">
                          <span
                            className="text-center text-[9px] font-semibold leading-tight text-white"
                            style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.7)' }}
                          >
                            {frame.text}
                            {frame.subText ? (
                              <span className="mt-0.5 block text-[7px] font-normal">{frame.subText}</span>
                            ) : null}
                          </span>
                        </figcaption>
                      ) : null}
                      <div className="mt-1 flex items-center justify-between text-[10px] text-mosh-faint">
                        <span>
                          #{frame.slideIndex + 1} {frame.shotKind}
                        </span>
                        <Button
                          variant="link"
                          disabled={regenBusy[regenKey] || deck.status !== 'success'}
                          loading={regenBusy[regenKey]}
                          onClick={() => void regenSlide(deck.id, frame.slideIndex)}
                          className="text-[10px]"
                        >
                          regen
                        </Button>
                      </div>
                    </figure>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] text-mosh-muted">
                {deck.caption} <span className="text-mosh-faint">{deck.hashtags.join(' ')}</span>
              </p>

              <details className="mt-2">
                <summary className="cursor-pointer text-[11px] text-mosh-faint hover:text-mosh-muted">
                  debug
                </summary>
                <pre className="mosh-scroll mt-1 max-h-64 overflow-auto rounded-mosh-sm bg-mosh-fg/5 p-2 font-mono text-[10px] text-mosh-faint">
                  {JSON.stringify(
                    {
                      seed: deck.seed,
                      deck: deck.frames.map((f) => ({ i: f.slideIndex, role: f.role, text: f.text })),
                      failedSlides: deck.failedSlides,
                      slidePrompts: deck.slidePrompts,
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
            </section>
          );
        })}
      </main>
    </div>
  );
}

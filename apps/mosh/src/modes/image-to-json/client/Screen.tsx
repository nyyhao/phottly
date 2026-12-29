'use client';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Braces, Camera, Download, ImagePlus, Lock, Smartphone, Trash2, X } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { Badge } from '@/components/mosh/badge';
import { CopyButton } from '@/components/mosh/copy-button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/mosh/dialog';
import { EmptyState } from '@/components/mosh/empty-state';
import { FieldButton } from '@/components/mosh/field-button';
import { IconButton } from '@/components/mosh/icon-button';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/mosh/segmented';
import { Skeleton } from '@/components/mosh/skeleton';
import { Textarea } from '@/components/mosh/textarea';
import {
  IMAGE_TO_JSON_INSTRUCTIONS_MAX_LENGTH,
  useImageToJson,
  type ImageToJsonStyle,
  type JsonRunCard,
} from './use-image-to-json';
import { paths } from '@/features/api/index';
import { ModeComposer, useSubmitShortcut } from '@/modes/_kit/ModeComposer';
import { ModeScreenBody } from '@/modes/_kit/ModeScreen';
const ACCEPT = 'image/png,image/jpeg,image/webp,image/avif';
const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});
function ReferenceChip({
  reference,
  uploading,
  onFile,
  onClear,
}: {
  reference: {
    assetId: string;
    url: string;
  } | null;
  uploading: boolean;
  onFile: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-2">
      <FieldButton
        caption="Reference photo"
        value={uploading ? 'Uploading…' : reference ? 'Added' : 'Upload a photo'}
        thumb={reference ? <img src={reference.url} alt="" /> : <ImagePlus />}
        empty={!reference}
        chevron={false}
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
        aria-label={reference ? 'Replace reference photo' : 'Upload a reference photo'}
      />
      {reference ? (
        <IconButton variant="ghost" size="sm" aria-label="Remove reference photo" title="Remove" onClick={onClear}>
          <X />
        </IconButton>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onFile(file);
        }}
      />
    </div>
  );
}
function ReferenceImage({
  assetId,
  variant,
  className,
}: {
  assetId: string | null;
  variant: 'thumbnail' | 'original';
  className?: string;
}) {
  const [src, setSrc] = useState(assetId ? paths.assetContent(assetId, variant) : null);
  if (!assetId || !src) {
    return (
      <div className={cn('grid place-items-center bg-mosh-field text-mosh-faint [&_svg]:size-7', className)}>
        <Braces />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={cn('bg-mosh-field object-cover', className)}
      onError={() => setSrc(variant === 'thumbnail' ? paths.assetContent(assetId, 'original') : null)}
    />
  );
}
function JsonPromptCard({ card, onOpen }: { card: JsonRunCard; onOpen: () => void }) {
  return (
    <div className="group relative flex flex-col gap-2">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${card.title ?? card.document.prompt_components.subject}`}
        className="relative block overflow-hidden rounded-[18px] ring-1 ring-inset ring-mosh-line outline-none transition focus-visible:ring-2 focus-visible:ring-mosh-accent"
      >
        <ReferenceImage
          assetId={card.referenceAssetId}
          variant="thumbnail"
          className="aspect-[4/5] w-full transition duration-300 group-hover:scale-[1.03]"
        />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-mosh-ink/70 to-transparent" />
        <Badge
          variant="overlay"
          size="sm"
          className="absolute bottom-2.5 left-2.5 max-w-[calc(100%-20px)] truncate"
        >
          <Braces />
          {card.document.meta_data.aspect_ratio}
        </Badge>
      </button>
      <div className="absolute right-2 top-2 opacity-100 transition-opacity [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
        <CopyButton
          iconOnly
          variant="overlay"
          size="sm"
          label="Copy prompt"
          value={card.document.full_prompt_string}
        />
      </div>
      <button type="button" onClick={onOpen} className="px-0.5 text-left outline-none" tabIndex={-1}>
        <p className="line-clamp-2 text-[13px] font-semibold leading-snug text-mosh-fg">
          {card.title ?? card.document.prompt_components.subject}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-mosh-faint">
          {DATE_FORMAT.format(new Date(card.createdAt))}
        </p>
      </button>
    </div>
  );
}
const DOCUMENT_ROWS = [
  { key: 'subject', label: 'Subject' },
  { key: 'environment', label: 'Environment' },
  { key: 'lighting', label: 'Lighting' },
  { key: 'camera_gear', label: 'Camera' },
  { key: 'processing', label: 'Processing' },
  { key: 'imperfections', label: 'Imperfections' },
] as const;
type DocumentView = 'prompt' | 'breakdown' | 'json';
const DOCUMENT_VIEWS = [
  { value: 'prompt', label: 'Prompt' },
  { value: 'breakdown', label: 'Breakdown' },
  { value: 'json', label: 'JSON' },
] as const;
function CopyBlock({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <section className="rounded-[18px] bg-mosh-field p-4 ring-1 ring-inset ring-mosh-field-line">
      <div className="flex items-center gap-2">
        <h3 className="mosh-kicker flex-1 text-[9.5px] text-mosh-faint">{label}</h3>
        <CopyButton size="xs" variant="ghost" label="Copy" value={value} />
      </div>
      {mono ? (
        <pre className="mosh-scroll mt-2 max-h-[46dvh] overflow-auto whitespace-pre-wrap break-words font-mono text-[11.5px] leading-relaxed text-mosh-muted">
          {value}
        </pre>
      ) : (
        <p className="mt-2 text-[14px] leading-relaxed text-mosh-fg">{value}</p>
      )}
    </section>
  );
}
function DocumentDialog({
  card,
  onClose,
  onDelete,
}: {
  card: JsonRunCard | null;
  onClose: () => void;
  onDelete: (runId: string) => void;
}) {
  const json = useMemo(() => (card ? JSON.stringify(card.document, null, 2) : ''), [card]);
  const [view, setView] = useState<DocumentView>('prompt');
  return (
    <Dialog
      open={card !== null}
      onOpenChange={(next) => {
        if (next) return;
        setView('prompt');
        onClose();
      }}
    >
      <DialogContent size="lg" className="sm:max-w-[1040px]">
        {card ? (
          <div className="flex min-h-0 flex-col md:flex-row">
            <div className="shrink-0 p-4 pb-0 md:w-[42%] md:p-6 md:pr-0">
              <ReferenceImage
                assetId={card.referenceAssetId}
                variant="original"
                className="mx-auto max-h-[34dvh] w-auto rounded-[20px] object-contain md:max-h-[calc(100dvh-120px)] md:w-full"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogHeader kicker={card.document.meta_data.style} className="sm:pt-6">
                <DialogTitle className="font-mosh-body text-[18px] font-bold normal-case leading-snug tracking-normal sm:text-[20px]">
                  {card.document.prompt_components.subject.replace(/\.$/, '')}
                </DialogTitle>
                <DialogDescription className="text-[13px]">
                  {DATE_FORMAT.format(new Date(card.createdAt))} · {card.document.meta_data.aspect_ratio}
                </DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-4">
                <Segmented
                  aria-label="View"
                  size="sm"
                  fit="content"
                  options={DOCUMENT_VIEWS}
                  value={view}
                  onValueChange={setView}
                />
                {view === 'prompt' ? (
                  <>
                    <CopyBlock label="Prompt" value={card.document.full_prompt_string} />
                    <CopyBlock label="Negative prompt" value={card.document.negative_prompt} />
                  </>
                ) : null}
                {view === 'breakdown' ? (
                  <dl className="divide-y divide-mosh-line">
                    {DOCUMENT_ROWS.map((row) => (
                      <div key={row.key} className="grid gap-1 py-3 first:pt-0 sm:grid-cols-[112px_1fr] sm:gap-4">
                        <dt className="mosh-kicker pt-0.5 text-[9.5px] text-mosh-faint">{row.label}</dt>
                        <dd className="text-[13.5px] leading-relaxed text-mosh-fg">
                          {card.document.prompt_components[row.key]}
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
                {view === 'json' ? <CopyBlock label="prompt.json" value={json} mono /> : null}
              </DialogBody>
              <DialogFooter className="sm:justify-between">
                <Button
                  variant="ghost"
                  onClick={() => {
                    onDelete(card.runId);
                    onClose();
                  }}
                >
                  <Trash2 />
                  Delete
                </Button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  {card.deliveryUrl ? (
                    <Button asChild variant="secondary">
                      <a href={card.deliveryUrl} download="prompt.json">
                        <Download />
                        .json
                      </a>
                    </Button>
                  ) : null}
                  <CopyButton variant="primary" label="Copy prompt" value={card.document.full_prompt_string} />
                </div>
              </DialogFooter>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
function PendingCard() {
  return (
    <div className="flex flex-col gap-2" aria-busy>
      <Skeleton className="aspect-[4/5] w-full rounded-[18px]" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-2.5 w-2/5" />
    </div>
  );
}
const STYLE_FIELD = {
  classic: { value: 'Classic', hint: 'The photo as it is — its own optics, light and grade.' },
  smartphone: { value: 'Smartphone', hint: 'Rewritten as an iPhone shot: 24mm, Smart HDR.' },
} as const;
function StyleField({
  style,
  onChange,
  disabled,
}: {
  style: ImageToJsonStyle;
  onChange: (next: ImageToJsonStyle) => void;
  disabled: boolean;
}) {
  const field = STYLE_FIELD[style];
  return (
    <FieldButton
      caption="Prompt style"
      value={field.value}
      thumb={style === 'smartphone' ? <Smartphone /> : <Camera />}
      chevron={false}
      disabled={disabled}
      title={field.hint}
      aria-label={`Prompt style: ${field.value}. ${field.hint} Activate to switch.`}
      onClick={() => onChange(style === 'classic' ? 'smartphone' : 'classic')}
    />
  );
}
export default function ImageToJsonScreen() {
  const studio = useImageToJson();
  const { blockedReason, generate, generating, submitting } = studio;
  const [openRunId, setOpenRunId] = useState<string | null>(null);
  const openCard = studio.cards.find((card) => card.runId === openRunId) ?? null;
  const submit = useCallback(() => void generate(), [generate]);
  useSubmitShortcut(blockedReason === null && !generating && !submitting, submit);
  if (!studio.entitled) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <ModeScreenBody className="grid place-items-center">
          <EmptyState
            illustration={<Lock />}
            title="Part of every paid plan"
            description="A reference photo in, a reusable JSON prompt out."
            actions={
              <Button
                onClick={() => studio.openCreditPaywall({ requiredCredits: 0, currentCredits: studio.credits })}
              >
                See plans
              </Button>
            }
          />
        </ModeScreenBody>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <ModeScreenBody className="pt-4">
        <div className="mx-auto grid w-full max-w-[1240px] grid-cols-[repeat(auto-fill,minmax(min(45%,184px),1fr))] gap-x-3 gap-y-5">
          {studio.pending.map((frame) => (
            <PendingCard key={frame.id} />
          ))}
          {studio.status === 'loading' && studio.pending.length === 0 ? <PendingCard /> : null}
          {studio.cards.map((card) => (
            <JsonPromptCard key={card.runId} card={card} onOpen={() => setOpenRunId(card.runId)} />
          ))}
          {studio.status === 'ready' && studio.cards.length === 0 && studio.pending.length === 0 ? (
            <EmptyState className="col-span-full" illustration={<Braces />} title="No prompt documents yet." />
          ) : null}
          {studio.status === 'error' ? (
            <EmptyState
              className="col-span-full"
              doodle="exclaim"
              title="The history did not load."
              actions={
                <Button variant="secondary" onClick={studio.refresh}>
                  Try again
                </Button>
              }
            />
          ) : null}
        </div>
      </ModeScreenBody>

      <ModeComposer
        prompt={
          <Textarea
            aria-label="Instructions (optional)"
            value={studio.instructions}
            onChange={(event) => studio.setInstructions(event.target.value)}
            disabled={studio.submitting}
            minRows={1}
            maxRows={3}
            maxLength={IMAGE_TO_JSON_INSTRUCTIONS_MAX_LENGTH}
            placeholder="Optional notes — “make it a night flash shot”, “for a fitness brand”…"
            className="mb-2.5"
          />
        }
        fields={
          <>
            <ReferenceChip
              reference={studio.reference}
              uploading={studio.uploading}
              onFile={(file) => void studio.upload(file)}
              onClear={() => studio.setReference(null)}
            />
            <StyleField style={studio.style} onChange={studio.setStyle} disabled={studio.submitting} />
          </>
        }
        creditCost={studio.creditCost}
        credits={studio.credits}
        blockedReason={blockedReason}
        generating={generating}
        submitting={submitting}
        onGenerate={submit}
      />

      <DocumentDialog
        card={openCard}
        onClose={() => setOpenRunId(null)}
        onDelete={(runId) => void studio.remove(runId)}
      />
    </div>
  );
}

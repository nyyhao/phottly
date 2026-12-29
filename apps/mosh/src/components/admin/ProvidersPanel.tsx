'use client';
import { useState, useTransition } from 'react';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { IconButton } from '@/components/mosh/icon-button';
import { ArrowDown, ArrowUp, Plug } from '@/components/mosh/icons';
import { Switch } from '@/components/mosh/switch';
import type { AdminProviderResponse, AdminProvidersResponse } from '@/contracts/admin';
import { saveProviderRouting } from '@/server/composition/http/admin-modes-actions';
import { FeedbackBanner, type Feedback } from './panel-kit';
export function ProvidersPanel({ initial }: { initial: AdminProvidersResponse }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial.providers);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [isSaving, startTransition] = useTransition();
  const dirty = draft.some(
    (provider, index) =>
      provider.id !== saved.providers[index]?.id || provider.enabled !== saved.providers[index]?.enabled,
  );
  const move = (index: number, offset: -1 | 1) => {
    setDraft((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      next.splice(index + offset, 0, moved!);
      return next;
    });
  };
  const toggle = (id: AdminProviderResponse['id'], enabled: boolean) => {
    setDraft((current) => current.map((provider) => (provider.id === id ? { ...provider, enabled } : provider)));
  };
  const save = () => {
    startTransition(async () => {
      const result = await saveProviderRouting({
        providers: draft.map((provider) => ({ provider: provider.id, enabled: provider.enabled })),
      });
      if (!result.ok) {
        setFeedback({ type: 'error', message: result.error.message });
        return;
      }
      setSaved(result.data);
      setDraft(result.data.providers);
      setFeedback({
        type: 'success',
        message: 'Provider routing saved. Every worker picks it up within seconds.',
      });
    });
  };
  const uncovered = saved.coverage.filter((entry) => entry.providers.length === 0);
  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Plug className="size-5 text-mosh-muted" />
          <h1 className="mosh-display text-[22px] text-mosh-fg">Providers</h1>
          <Badge variant="outline">{draft.length}</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={!dirty || isSaving}
            onClick={() => setDraft(saved.providers)}
          >
            Discard
          </Button>
          <Button size="sm" disabled={!dirty} loading={isSaving} onClick={save}>
            Save routing
          </Button>
        </div>
      </div>
      <p className="max-w-2xl text-[13.5px] leading-snug text-mosh-muted">
        Providers run in the order shown. The studio skips disabled providers, providers without credentials and
        providers that cannot run the selected model. Keep API keys in the server environment.
      </p>

      <FeedbackBanner feedback={feedback} />

      <ol className="divide-y divide-mosh-line rounded-[20px] ring-1 ring-mosh-line">
        {draft.map((provider, index) => (
          <li key={provider.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
            <span className="w-6 text-center text-[13px] font-bold text-mosh-faint">{index + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-bold text-mosh-fg">{provider.label}</span>
                <code className="text-[12px] text-mosh-faint">{provider.id}</code>
                {provider.configured ? (
                  <Badge size="sm">configured</Badge>
                ) : (
                  <Badge size="sm" variant="danger">
                    missing {provider.credentialEnv.join(', ')}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-[12.5px] text-mosh-faint">{describeServes(provider)}</p>
            </div>
            <div className="flex items-center gap-1">
              <IconButton
                size="xs"
                variant="ghost"
                aria-label={`Move ${provider.label} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp />
              </IconButton>
              <IconButton
                size="xs"
                variant="ghost"
                aria-label={`Move ${provider.label} down`}
                disabled={index === draft.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown />
              </IconButton>
              <Switch
                aria-label={`${provider.label} on`}
                checked={provider.enabled}
                onCheckedChange={(enabled) => toggle(provider.id, enabled)}
              />
            </div>
          </li>
        ))}
      </ol>

      <section className="space-y-2">
        <h2 className="text-[15px] font-bold text-mosh-fg">Who renders each model (saved routing)</h2>
        {uncovered.length > 0 ? (
          <FeedbackBanner
            feedback={{
              type: 'error',
              message: `No provider serves ${uncovered.map((entry) => entry.label).join(', ')}: runs on these models will fail.`,
            }}
          />
        ) : null}
        <ul className="grid gap-1 text-[13px] sm:grid-cols-2">
          {saved.coverage.map((entry) => (
            <li
              key={entry.model}
              className="flex items-center justify-between gap-3 rounded-[12px] px-3 py-2 ring-1 ring-mosh-line"
            >
              <span className="font-semibold text-mosh-fg">{entry.label}</span>
              <span className={entry.providers.length === 0 ? 'text-mosh-danger-text' : 'text-mosh-muted'}>
                {entry.providers.length === 0 ? 'nobody' : entry.providers.join(' → ')}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
function describeServes(provider: AdminProviderResponse): string {
  const parts = [
    provider.imageModels.length > 0 ? `${provider.imageModels.length} image models` : null,
    provider.videoModels.length > 0 ? `${provider.videoModels.length} video models` : null,
    provider.textModels.length > 0 ? `text: ${provider.textModels.join(', ')}` : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? `Serves ${parts.join(' · ')}` : 'Serves nothing yet';
}

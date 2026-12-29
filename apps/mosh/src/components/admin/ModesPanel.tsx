'use client';
import { useState, useTransition } from 'react';
import { Badge } from '@/components/mosh/badge';
import { Button } from '@/components/mosh/button';
import { Layers } from '@/components/mosh/icons';
import { Segmented } from '@/components/mosh/segmented';
import type { AdminModeResponse } from '@/contracts/admin';
import type { ModeAvailability } from '@/contracts/generation';
import { setModeAvailability } from '@/server/composition/http/admin-modes-actions';
import { FeedbackBanner, type Feedback } from './panel-kit';
const AVAILABILITY_OPTIONS: {
  value: ModeAvailability;
  label: string;
}[] = [
  { value: 'active', label: 'Everyone' },
  { value: 'admin_only', label: 'Admins' },
  { value: 'disabled', label: 'Off' },
];
const AVAILABILITY_LABEL: Record<ModeAvailability, string> = {
  active: 'everyone',
  admin_only: 'admins only',
  disabled: 'off',
};
const AVAILABILITY_SENTENCE: Record<ModeAvailability, string> = {
  active: 'is now open to everyone',
  admin_only: 'is now open to admins only',
  disabled: 'is now switched off',
};
export function ModesPanel({ initialModes }: { initialModes: AdminModeResponse[] }) {
  const [modes, setModes] = useState(initialModes);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const save = (mode: AdminModeResponse, availability: ModeAvailability | null) => {
    setPendingKey(mode.key);
    startTransition(async () => {
      const result = await setModeAvailability({ mode: mode.key, availability });
      setPendingKey(null);
      if (!result.ok) {
        setFeedback({ type: 'error', message: result.error.message });
        return;
      }
      setModes((current) => current.map((entry) => (entry.key === mode.key ? result.data : entry)));
      setFeedback({
        type: 'success',
        message: `${mode.labels.product} ${AVAILABILITY_SENTENCE[result.data.availability]}.`,
      });
    });
  };
  const overridden = modes.filter((mode) => mode.override !== null).length;
  return (
    <div className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="size-5 text-mosh-muted" />
          <h1 className="mosh-display text-[22px] text-mosh-fg">Modes</h1>
          <Badge variant="outline">{modes.length}</Badge>
          {overridden > 0 ? <Badge variant="warn">{overridden} overridden</Badge> : null}
        </div>
      </div>
      <p className="max-w-2xl text-[13.5px] leading-snug text-mosh-muted">
        Each generation mode is one folder in <code>src/modes</code>. Choose who may start it: everyone, admins
        only (for testing), or nobody. The mode&apos;s own default is marked; picking it again clears your
        override.
      </p>

      <FeedbackBanner feedback={feedback} />

      <ul className="divide-y divide-mosh-line rounded-[20px] ring-1 ring-mosh-line">
        {modes.map((mode) => (
          <li key={mode.key} className="flex flex-wrap items-center gap-4 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-bold text-mosh-fg">{mode.labels.product}</span>
                <code className="text-[12px] text-mosh-faint">{mode.key}</code>
                <Badge size="sm" variant="outline">
                  {mode.outputKind}
                </Badge>
                {mode.override !== null ? (
                  <Badge size="sm" variant="warn">
                    override
                  </Badge>
                ) : null}
              </div>
              <p className="mt-1 text-[12.5px] text-mosh-faint">
                Default: {AVAILABILITY_LABEL[mode.defaultAvailability]} · {mode.models.length} model
                {mode.models.length === 1 ? '' : 's'} · planning: {mode.planning}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Segmented
                size="sm"
                className="w-auto"
                aria-label={`Who may start ${mode.labels.product}`}
                options={AVAILABILITY_OPTIONS.map((option) => ({
                  ...option,
                  label: option.value === mode.defaultAvailability ? `${option.label} •` : option.label,
                }))}
                value={mode.availability}
                onValueChange={(availability) => save(mode, availability)}
              />
              {mode.override !== null ? (
                <Button
                  size="xs"
                  variant="ghost"
                  loading={pendingKey === mode.key}
                  onClick={() => save(mode, null)}
                >
                  Reset
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

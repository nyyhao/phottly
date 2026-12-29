'use client';
import { Upload } from '@/components/mosh/icons';
import { Button } from '@/components/mosh/button';
import { Doodle } from '@/components/mosh/doodle';
function WelcomeHero({
  canUploadCustomPersona,
  onOpenCastPicker,
  onOpenUpgrade,
}: {
  canUploadCustomPersona: boolean;
  onOpenCastPicker: () => void;
  onOpenUpgrade: () => void;
}) {
  return (
    <div className="mx-auto flex h-full w-full max-w-[920px] flex-col items-center justify-center px-4 text-center">
      <p className="mosh-kicker text-mosh-accent-text">Your cast</p>
      <h1 className="mosh-display mt-5 text-[clamp(48px,9vw,112px)] leading-[0.88] text-mosh-fg">
        Your roster
        <br />
        is{' '}
        <span className="relative inline-block text-mosh-accent-display">
          empty
          <Doodle
            kind="circle"
            stroke={3.5}
            className="absolute -inset-x-[0.18em] -inset-y-[0.16em] h-[calc(100%+0.32em)] w-[calc(100%+0.36em)] text-mosh-fg"
          />
        </span>
      </h1>
      <div className="mt-9 flex flex-col items-center gap-3">
        {canUploadCustomPersona ? (
          <Button size="lg" onClick={onOpenCastPicker}>
            <Upload />
            Upload a face
          </Button>
        ) : (
          <Button size="lg" onClick={onOpenUpgrade}>
            Choose a plan
          </Button>
        )}
        <p className="text-[12.5px] font-semibold text-mosh-faint">One face, good light, looking at the camera.</p>
      </div>
    </div>
  );
}
export { WelcomeHero };

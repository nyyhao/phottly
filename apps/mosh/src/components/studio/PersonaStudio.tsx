'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from '@/components/mosh/icons';
import { IconButton } from '@/components/mosh/icon-button';
import { cn } from '@/lib/utils';
import { PickerUploadBlock } from './PersonaPickerModal.parts';
import { PersonaStudioList } from './PersonaStudioList';
import { PersonaStudioDetail } from './PersonaStudioDetail';
import type { PersonaStudioProps } from './PersonaPickerModal.types';
const TWO_PANE_QUERY = '(min-width: 768px)';
export function PersonaStudio({
  open,
  onClose,
  personas,
  activePersonaId,
  activeBaseAssetId,
  activeBaseUrl,
  focusPersonaId = null,
  onClearBaseRef,
  onPickPersonaBase,
  onRenamePersona,
  onSetThumbnail,
  onUploadBase,
  onUploadAngle,
  onDeleteExtra,
  onDeletePersona,
  canUploadCustomPersona = false,
  onUploadCustomPersona,
  onOpenUpgrade,
  uploadingCustomPersona = false,
  customPersonaUploadError = null,
  busyId = null,
  uploading = false,
  uploadTarget = null,
  error = null,
}: PersonaStudioProps) {
  const [pane, setPane] = useState<'list' | 'detail'>(() => (focusPersonaId ? 'detail' : 'list'));
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [drilled, setDrilled] = useState(false);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevFocusId, setPrevFocusId] = useState(focusPersonaId);
  if (open !== prevOpen || focusPersonaId !== prevFocusId) {
    setPrevOpen(open);
    setPrevFocusId(focusPersonaId);
    if (open) {
      setPickedId(null);
      setPane(focusPersonaId ? 'detail' : 'list');
      setDrilled(false);
    }
  }
  const detailId = pickedId ?? focusPersonaId ?? activePersonaId ?? personas[0]?.anchor.id ?? null;
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const twoPane = window.matchMedia(TWO_PANE_QUERY).matches;
      if (!twoPane && pane === 'detail' && drilled) {
        setPane('list');
        return;
      }
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, pane, drilled]);
  if (typeof document === 'undefined') return null;
  const detailPersona = personas.find((persona) => persona.anchor.id === detailId) ?? null;
  const isShooting = detailPersona?.anchor.id === activePersonaId;
  const timelineBaseUrl =
    isShooting &&
    activeBaseAssetId !== null &&
    detailPersona !== null &&
    !detailPersona.bases.some((base) => base.id === activeBaseAssetId)
      ? activeBaseUrl
      : null;
  const selectPersona = (personaId: string) => {
    setPickedId(personaId);
    setPane('detail');
    setDrilled(true);
    if (personaId !== activePersonaId) onPickPersonaBase(personaId, personaId);
  };
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="persona-studio"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          data-ground="ink"
          className="mosh-ground fixed inset-0 z-[80] flex"
          style={{
            height: '100vh',
            maxHeight: '100dvh',
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Cast studio"
        >
          {personas.length === 0 ? (
            <EmptyStudio
              onClose={onClose}
              canUploadCustomPersona={canUploadCustomPersona}
              onUploadCustomPersona={onUploadCustomPersona}
              onOpenUpgrade={onOpenUpgrade}
              uploadingCustomPersona={uploadingCustomPersona}
              customPersonaUploadError={customPersonaUploadError}
            />
          ) : (
            <>
              <aside
                className={cn(
                  'h-full min-h-0 w-full min-w-0 flex-col border-mosh-line md:flex md:w-[288px] md:shrink-0 md:border-r',
                  pane === 'detail' ? 'hidden' : 'flex',
                )}
              >
                <PersonaStudioList
                  personas={personas}
                  activePersonaId={activePersonaId}
                  detailPersonaId={detailId}
                  onSelectPersona={selectPersona}
                  canUploadCustomPersona={canUploadCustomPersona}
                  onUploadCustomPersona={onUploadCustomPersona}
                  onOpenUpgrade={onOpenUpgrade}
                  uploadingCustomPersona={uploadingCustomPersona}
                  customPersonaUploadError={customPersonaUploadError}
                  onClose={onClose}
                />
              </aside>

              <main
                className={cn(
                  'h-full min-h-0 min-w-0 flex-1 flex-col',
                  pane === 'detail' ? 'flex' : 'hidden md:flex',
                )}
              >
                {detailPersona ? (
                  <PersonaStudioDetail
                    key={detailPersona.anchor.id}
                    persona={detailPersona}
                    isShooting={isShooting}
                    activeBaseAssetId={activeBaseAssetId}
                    timelineBaseUrl={timelineBaseUrl}
                    onClearBaseRef={onClearBaseRef}
                    backTarget={drilled ? 'cast' : 'exit'}
                    onBack={() => (drilled ? setPane('list') : onClose())}
                    onPickBase={onPickPersonaBase}
                    onRename={onRenamePersona}
                    onSetThumbnail={onSetThumbnail}
                    onUploadBase={onUploadBase}
                    onUploadAngle={onUploadAngle}
                    onDeleteExtra={onDeleteExtra}
                    onDeletePersona={onDeletePersona}
                    busyId={busyId}
                    uploading={uploading}
                    uploadTarget={uploadTarget}
                    error={error}
                    onDone={onClose}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-6 text-center">
                    <p className="text-[13px] text-mosh-muted">Pick someone from the cast.</p>
                  </div>
                )}
              </main>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
function EmptyStudio({
  onClose,
  canUploadCustomPersona,
  onUploadCustomPersona,
  onOpenUpgrade,
  uploadingCustomPersona,
  customPersonaUploadError,
}: {
  onClose: () => void;
  canUploadCustomPersona: boolean;
  onUploadCustomPersona?: (file: File, name: string) => Promise<void>;
  onOpenUpgrade?: () => void;
  uploadingCustomPersona: boolean;
  customPersonaUploadError: string | null;
}) {
  return (
    <div className="relative flex h-full w-full items-center justify-center px-5">
      <IconButton
        aria-label="Close the cast studio"
        variant="ghost"
        size="sm"
        className="absolute right-4 top-4"
        onClick={onClose}
      >
        <X />
      </IconButton>

      <div className="w-full max-w-[440px]">
        <p className="mosh-kicker text-mosh-faint">cast</p>
        <h2 className="mosh-display mb-4 mt-2 text-[26px] leading-[0.95] text-mosh-fg">
          Nobody in the studio yet.
        </h2>
        {onUploadCustomPersona && (
          <PickerUploadBlock
            canUploadCustomPersona={canUploadCustomPersona}
            hasPhotos={false}
            onUpload={onUploadCustomPersona}
            uploading={uploadingCustomPersona}
            uploadError={customPersonaUploadError}
            onClose={onClose}
            onOpenUpgrade={onOpenUpgrade}
          />
        )}
      </div>
    </div>
  );
}

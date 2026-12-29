import type { PersonaAngleSlot } from './persona-references';
import type { StudioAsset } from './studio.types';
export type PersonaItem = {
  id: string;
  name: string;
  url: string | null;
  subtitle?: string;
};
export type PersonaRefItem = {
  id: string;
  url: string;
  name: string | null;
  isAnchor: boolean;
};
export type PersonaAngleItem = {
  id: string;
  url: string;
  slot: PersonaAngleSlot;
};
export type PersonaCastEntry = {
  anchor: StudioAsset;
  thumbUrl: string;
  bases: PersonaRefItem[];
  angles: PersonaAngleItem[];
};
export type PersonaStudioProps = {
  open: boolean;
  onClose: () => void;
  personas: PersonaCastEntry[];
  activePersonaId: string | null;
  activeBaseAssetId: string | null;
  activeBaseUrl: string | null;
  focusPersonaId?: string | null;
  onClearBaseRef: () => void;
  onPickPersonaBase: (personaId: string, assetId: string) => void;
  onRenamePersona: (personaId: string, name: string) => void;
  onSetThumbnail: (personaId: string, assetId: string) => void;
  onUploadBase: (personaId: string) => void;
  onUploadAngle: (personaId: string, slot: PersonaAngleSlot) => void;
  onDeleteExtra: (id: string) => void;
  onDeletePersona: (personaId: string) => void;
  canUploadCustomPersona?: boolean;
  onUploadCustomPersona?: (file: File, name: string) => Promise<void>;
  onOpenUpgrade?: () => void;
  uploadingCustomPersona?: boolean;
  customPersonaUploadError?: string | null;
  busyId?: string | null;
  uploading?: boolean;
  uploadTarget?: 'base' | PersonaAngleSlot | null;
  error?: string | null;
};

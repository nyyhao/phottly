import { useEffect, useRef } from 'react';
type ItemWithId = {
  id: string;
};
type UseAutoSelectPersonaParams = {
  selectedPersonaId: string;
  personas: ItemWithId[];
  onSelectPersona: (id: string) => void;
};
export function useAutoSelectPersona({
  selectedPersonaId,
  personas,
  onSelectPersona,
}: UseAutoSelectPersonaParams): void {
  const hasAutoSelected = useRef(false);
  useEffect(() => {
    if (hasAutoSelected.current) {
      return;
    }
    if (selectedPersonaId) {
      return;
    }
    if (personas.length > 0) {
      onSelectPersona(personas[0].id);
      hasAutoSelected.current = true;
    }
  }, [personas, onSelectPersona, selectedPersonaId]);
}

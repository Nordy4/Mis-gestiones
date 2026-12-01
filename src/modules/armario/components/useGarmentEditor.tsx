import { useState } from 'react';
import { ConfirmSheet } from '@/core/components/Sheet';
import { armarioRepo } from '../data/hooks';
import type { ClosetSection, Garment } from '../data/types';
import { GarmentSheet } from './GarmentSheet';
import { garmentDetails } from '../lib/label';

type State = { kind: 'add'; sectionId: string | null } | { kind: 'edit'; garment: Garment } | null;

/** Hoja de añadir/editar prenda + confirmación de borrado, compartida por las pantallas del armario. */
export function useGarmentEditor(sections: ClosetSection[]) {
  const [state, setState] = useState<State>(null);
  const [deleting, setDeleting] = useState<Garment | null>(null);
  const editing = state?.kind === 'edit' ? state.garment : null;

  const element = (
    <>
      <GarmentSheet
        open={state !== null}
        sections={sections}
        garment={editing}
        initialSectionId={state?.kind === 'add' ? state.sectionId : null}
        onDelete={() => {
          setDeleting(editing);
          setState(null);
        }}
        onClose={() => setState(null)}
      />
      <ConfirmSheet
        open={deleting !== null}
        title="¿Borrar esta prenda?"
        message={
          <>
            {deleting && garmentDetails(deleting) && (
              <p className="mb-1 font-medium text-text">{garmentDetails(deleting)}</p>
            )}
            Los outfits que la usan la seguirán mostrando como «ya no está».
          </>
        }
        confirmLabel="Borrar"
        danger
        onConfirm={() => deleting && armarioRepo.archiveGarment(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );

  return {
    openAdd: (sectionId: string | null = null) => setState({ kind: 'add', sectionId }),
    openEdit: (garment: Garment) => setState({ kind: 'edit', garment }),
    element,
  };
}

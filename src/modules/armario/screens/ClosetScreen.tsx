import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, Plus, Settings2, Shirt } from 'lucide-react';
import { Screen } from '@/core/components/Screen';
import { Button, IconButton } from '@/core/components/Button';
import { EmptyState } from '@/core/components/EmptyState';
import { useGarments, useSections } from '../data/hooks';
import type { Garment } from '../data/types';
import { ArmarioTabs } from '../components/ArmarioTabs';
import { GarmentPhoto } from '../components/GarmentPhoto';
import { SectionsSheet } from '../components/SectionsSheet';
import { useGarmentEditor } from '../components/useGarmentEditor';
import { armarioPaths } from '../paths';
import { garmentLabel } from '../lib/label';

/** Agrupa las prendas activas por sección. */
function groupBySection(garments: Garment[]) {
  const map = new Map<string, Garment[]>();
  for (const g of garments) map.set(g.sectionId, [...(map.get(g.sectionId) ?? []), g]);
  return map;
}

/** Armario general: cada sección con una tira de fotos de sus prendas. */
export function ClosetScreen() {
  const sections = useSections();
  const garments = useGarments();
  const [managing, setManaging] = useState(false);
  const editor = useGarmentEditor(sections ?? []);

  const bySection = useMemo(() => groupBySection(garments ?? []), [garments]);
  const counts = useMemo(() => new Map([...bySection].map(([k, v]) => [k, v.length])), [bySection]);
  const total = garments?.length ?? 0;

  return (
    <Screen
      title="Armario"
      subtitle={garments ? `${total} prenda${total === 1 ? '' : 's'}` : undefined}
      backTo="/"
      actions={
        <IconButton label="Gestionar secciones" onClick={() => setManaging(true)}>
          <Settings2 className="size-5" />
        </IconButton>
      }
      footer={
        <div className="space-y-2">
          <Button size="lg" block onClick={() => editor.openAdd()} disabled={!sections?.length}>
            <Plus className="size-5" /> Añadir prenda
          </Button>
          <ArmarioTabs />
        </div>
      }
    >
      {sections && sections.length === 0 && (
        <EmptyState icon={Shirt} title="No hay secciones">
          Crea tu primera sección con el botón de ajustes de arriba.
        </EmptyState>
      )}

      {sections && garments && total === 0 && sections.length > 0 && (
        <p className="mb-4 rounded-2xl bg-surface p-4 text-sm text-muted">
          Pulsa «Añadir prenda» y haz una foto: el fondo se pone blanco automáticamente. Lo mejor es la prenda
          extendida sobre un fondo liso y con buena luz.
        </p>
      )}

      <div className="space-y-3">
        {sections?.map((s) => {
          const list = bySection.get(s.id) ?? [];
          return (
            <section key={s.id} aria-label={s.name}>
              <div className="flex items-center">
                <Link
                  to={armarioPaths.section(s.id)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-1 active:opacity-70"
                >
                  <h2 className="truncate font-semibold">{s.name}</h2>
                  <span className="text-sm text-muted">· {list.length}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted" />
                </Link>
                <IconButton label={`Añadir en ${s.name}`} onClick={() => editor.openAdd(s.id)}>
                  <Plus className="size-5" />
                </IconButton>
              </div>
              {list.length > 0 && (
                <ul className="-mx-4 mt-1 mb-2 flex snap-x gap-2 overflow-x-auto px-4 pb-1">
                  {list.map((g) => (
                    <li key={g.id} className="w-24 shrink-0 snap-start">
                      <button
                        type="button"
                        onClick={() => editor.openEdit(g)}
                        className="block w-full text-left active:opacity-70"
                      >
                        <GarmentPhoto photoId={g.photoId} alt={garmentLabel(g) || s.name} />
                        {garmentLabel(g) && (
                          <span className="mt-1 block truncate text-xs text-muted">{garmentLabel(g)}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {editor.element}
      <SectionsSheet open={managing} sections={sections ?? []} counts={counts} onClose={() => setManaging(false)} />
    </Screen>
  );
}

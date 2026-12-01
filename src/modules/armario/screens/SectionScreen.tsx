import { useParams } from 'react-router';
import { Plus, Shirt } from 'lucide-react';
import { Screen } from '@/core/components/Screen';
import { Button } from '@/core/components/Button';
import { EmptyState } from '@/core/components/EmptyState';
import { NotFoundScreen } from '@/core/components/NotFoundScreen';
import { useGarments, useSections } from '../data/hooks';
import { GarmentPhoto } from '../components/GarmentPhoto';
import { useGarmentEditor } from '../components/useGarmentEditor';
import { armarioPaths } from '../paths';
import { garmentLabel } from '../lib/label';
import { formatMoney } from '@/core/lib/format';

/** Todas las prendas de una sección en cuadrícula. */
export function SectionScreen() {
  const { id = '' } = useParams();
  const sections = useSections();
  const garments = useGarments();
  const editor = useGarmentEditor(sections ?? []);

  if (!sections || !garments) return null;
  const section = sections.find((s) => s.id === id);
  if (!section) return <NotFoundScreen />;
  const list = garments.filter((g) => g.sectionId === id);

  return (
    <Screen
      title={section.name}
      subtitle={`${list.length} prenda${list.length === 1 ? '' : 's'}`}
      backTo={armarioPaths.home}
      footer={
        <Button size="lg" block onClick={() => editor.openAdd(id)}>
          <Plus className="size-5" /> Añadir prenda
        </Button>
      }
    >
      {list.length === 0 ? (
        <EmptyState icon={Shirt} title="Sección vacía">
          Añade tu primera prenda con el botón de abajo.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {list.map((g) => (
            <li key={g.id}>
              <button type="button" onClick={() => editor.openEdit(g)} className="block w-full text-left active:opacity-70">
                <GarmentPhoto photoId={g.photoId} alt={garmentLabel(g) || section.name} />
                {garmentLabel(g) && <span className="mt-1 block truncate text-xs text-muted">{garmentLabel(g)}</span>}
                {g.priceCents !== null && (
                  <span className="block text-xs font-medium text-text tabular-nums">{formatMoney(g.priceCents)}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {editor.element}
    </Screen>
  );
}

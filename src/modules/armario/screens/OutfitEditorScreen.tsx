import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Check, Shirt, Trash2, X } from 'lucide-react';
import { Screen } from '@/core/components/Screen';
import { Button, IconButton } from '@/core/components/Button';
import { ConfirmSheet } from '@/core/components/Sheet';
import { Field } from '@/core/components/Field';
import { EmptyState } from '@/core/components/EmptyState';
import { NotFoundScreen } from '@/core/components/NotFoundScreen';
import { armarioRepo, useGarments, useGarmentsById, useOutfit, useSections } from '../data/hooks';
import { GarmentPhoto } from '../components/GarmentPhoto';
import { armarioPaths } from '../paths';
import { garmentLabel } from '../lib/label';

/** Crear o editar un outfit: nombre + prendas elegidas libremente de cualquier sección. */
export function OutfitEditorScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  const outfit = useOutfit(id);
  const sections = useSections();
  const garments = useGarments();
  const byId = useGarmentsById();

  const [name, setName] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Rellena el formulario una vez cuando llega el outfit (no al cambiar luego en la BD).
  useEffect(() => {
    if (outfit && outfit.id !== loadedId) {
      setName(outfit.name);
      setSelected(outfit.garmentIds);
      setLoadedId(outfit.id);
    }
  }, [outfit, loadedId]);

  const bySection = useMemo(() => {
    const map = new Map<string, typeof garments>();
    for (const g of garments ?? []) map.set(g.sectionId, [...(map.get(g.sectionId) ?? []), g]);
    return map;
  }, [garments]);

  if (!sections || !garments || !byId || outfit === undefined) return null;
  if (id && (!outfit || outfit.archivedAt)) return <NotFoundScreen />;

  const toggle = (gid: string) =>
    setSelected((list) => (list.includes(gid) ? list.filter((x) => x !== gid) : [...list, gid]));
  const valid = name.trim() !== '' && selected.length > 0;

  async function save() {
    try {
      const input = { name, garmentIds: selected };
      if (outfit) await armarioRepo.updateOutfit(outfit.id, input);
      else await armarioRepo.addOutfit(input);
      navigate(armarioPaths.outfits, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Screen
      title={outfit ? 'Editar outfit' : 'Nuevo outfit'}
      backTo={armarioPaths.outfits}
      actions={
        outfit && (
          <IconButton label="Borrar outfit" onClick={() => setDeleting(true)}>
            <Trash2 className="size-5" />
          </IconButton>
        )
      }
      footer={
        <Button size="lg" block disabled={!valid} onClick={save}>
          {!name.trim()
            ? 'Ponle un nombre'
            : selected.length === 0
              ? 'Elige alguna prenda'
              : `Guardar outfit · ${selected.length} prenda${selected.length === 1 ? '' : 's'}`}
        </Button>
      }
    >
      <Field
        label="Nombre"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="p. ej. Cena de viernes"
        maxLength={60}
        autoFocus={!outfit}
      />

      {/* Elegidas */}
      <h2 className="mt-5 mb-2 text-xs font-medium tracking-wide text-muted uppercase">
        Elegidas ({selected.length})
      </h2>
      {selected.length === 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-sm text-muted">Toca las prendas de abajo para añadirlas.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {selected.map((gid) => {
            const g = byId.get(gid);
            const gone = !g || !!g.archivedAt;
            return (
              <li key={gid}>
                <button
                  type="button"
                  onClick={() => toggle(gid)}
                  className="relative block w-full active:opacity-70"
                  aria-label={`Quitar ${(g && garmentLabel(g)) || 'prenda'}`}
                >
                  <GarmentPhoto photoId={g?.photoId ?? null} alt={(g && garmentLabel(g)) || 'Prenda'}className={gone ? 'opacity-40' : ''} />
                  <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white">
                    <X className="size-4" />
                  </span>
                  {gone && <span className="mt-1 block text-xs text-amber-300">Ya no está</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {/* Armario por secciones */}
      {garments.length === 0 && (
        <EmptyState icon={Shirt} title="Tu armario está vacío">
          Añade prendas en la pestaña Armario para poder combinarlas.
        </EmptyState>
      )}
      <div className="mt-6 space-y-5">
        {sections.map((s) => {
          const list = bySection.get(s.id) ?? [];
          if (list.length === 0) return null;
          return (
            <section key={s.id} aria-label={s.name}>
              <h2 className="mb-2 font-semibold">{s.name}</h2>
              <ul className="grid grid-cols-4 gap-2">
                {list.map((g) => {
                  const on = selected.includes(g.id);
                  return (
                    <li key={g.id}>
                      <button
                        type="button"
                        onClick={() => toggle(g.id)}
                        aria-pressed={on}
                        aria-label={garmentLabel(g) || s.name}
                        className={`relative block w-full rounded-xl ring-offset-2 ring-offset-bg active:opacity-70 ${on ? 'ring-2 ring-accent' : ''}`}
                      >
                        <GarmentPhoto photoId={g.photoId} alt={garmentLabel(g) || s.name} />
                        {on && (
                          <span className="bg-accent-gradient absolute top-1 right-1 grid size-6 place-items-center rounded-full text-white">
                            <Check className="size-4" />
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <ConfirmSheet
        open={deleting}
        title="¿Borrar este outfit?"
        message={outfit?.name}
        confirmLabel="Borrar"
        danger
        onConfirm={() => {
          if (!outfit) return;
          void armarioRepo.archiveOutfit(outfit.id).then(() => navigate(armarioPaths.outfits, { replace: true }));
        }}
        onClose={() => setDeleting(false)}
      />
    </Screen>
  );
}

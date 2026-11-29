import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { Sheet } from '@/core/components/Sheet';
import { Button, IconButton } from '@/core/components/Button';
import { armarioRepo } from '../data/hooks';
import type { ClosetSection } from '../data/types';

interface Props {
  open: boolean;
  sections: ClosetSection[];
  /** Prendas por sección (para avisar antes de borrar). */
  counts: Map<string, number>;
  onClose: () => void;
}

function SectionRow({
  s,
  first,
  last,
  count,
  onError,
}: {
  s: ClosetSection;
  first: boolean;
  last: boolean;
  count: number;
  onError: (msg: string | null) => void;
}) {
  const [name, setName] = useState(s.name);
  const save = () => {
    if (name.trim() === s.name) return;
    if (!name.trim()) return setName(s.name);
    armarioRepo.renameSection(s.id, name).catch((e: Error) => onError(e.message));
  };
  return (
    <li className="flex items-center gap-1 py-1.5">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget.blur(), e.preventDefault())}
        maxLength={60}
        aria-label={`Nombre de la sección ${s.name}`}
        className="h-11 min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 text-text outline-none focus:border-accent focus:bg-bg"
      />
      <span className="w-7 shrink-0 text-right text-xs text-muted tabular-nums">{count}</span>
      <IconButton label={`Subir ${s.name}`} disabled={first} onClick={() => void armarioRepo.moveSection(s.id, -1)}>
        <ChevronUp className="size-5" />
      </IconButton>
      <IconButton label={`Bajar ${s.name}`} disabled={last} onClick={() => void armarioRepo.moveSection(s.id, 1)}>
        <ChevronDown className="size-5" />
      </IconButton>
      <IconButton
        label={`Borrar ${s.name}`}
        onClick={() =>
          armarioRepo.archiveSection(s.id).then(
            () => onError(null),
            (e: Error) => onError(e.message),
          )
        }
      >
        <Trash2 className="size-5" />
      </IconButton>
    </li>
  );
}

/** Gestionar secciones: renombrar (tocando el nombre), ordenar, borrar (si está vacía) y añadir. */
export function SectionsSheet({ open, sections, counts, onClose }: Props) {
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await armarioRepo.addSection(newName);
      setNewName('');
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <Sheet
      open={open}
      title="Secciones"
      onClose={() => {
        setError(null);
        onClose();
      }}
    >
      <div className="max-h-[75vh] overflow-y-auto pb-1">
        <p className="mb-2 text-xs text-muted">Toca un nombre para cambiarlo. Solo se borran las secciones vacías.</p>
        <ul className="divide-y divide-border/60 border-y border-border/60">
          {sections.map((s, i) => (
            <SectionRow
              key={s.id}
              s={s}
              first={i === 0}
              last={i === sections.length - 1}
              count={counts.get(s.id) ?? 0}
              onError={setError}
            />
          ))}
        </ul>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        <form className="mt-4 flex gap-2" onSubmit={add}>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nueva sección"
            maxLength={60}
            aria-label="Nombre de la nueva sección"
            className="h-12 min-w-0 flex-1 rounded-xl border border-border bg-bg px-3 text-text outline-none placeholder:text-muted/60 focus:border-accent"
          />
          <Button type="submit" size="lg" disabled={!newName.trim()} aria-label="Añadir sección">
            <Plus className="size-5" />
          </Button>
        </form>
      </div>
    </Sheet>
  );
}

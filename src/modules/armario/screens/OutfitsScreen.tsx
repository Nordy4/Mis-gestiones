import { Link, useNavigate } from 'react-router';
import { Plus, Sparkles } from 'lucide-react';
import { Screen } from '@/core/components/Screen';
import { Button } from '@/core/components/Button';
import { EmptyState } from '@/core/components/EmptyState';
import { useGarmentsById, useOutfits } from '../data/hooks';
import type { Garment } from '../data/types';
import { ArmarioTabs } from '../components/ArmarioTabs';
import { OutfitCollage } from '../components/OutfitCollage';
import { armarioPaths } from '../paths';

/** Mis combinaciones guardadas. */
export function OutfitsScreen() {
  const outfits = useOutfits();
  const byId = useGarmentsById();
  const navigate = useNavigate();

  return (
    <Screen
      title="Outfits"
      subtitle={outfits ? `${outfits.length} combinaci${outfits.length === 1 ? 'ón' : 'ones'}` : undefined}
      backTo="/"
      footer={
        <div className="space-y-2">
          <Button size="lg" block onClick={() => navigate(armarioPaths.newOutfit)}>
            <Plus className="size-5" /> Nuevo outfit
          </Button>
          <ArmarioTabs />
        </div>
      }
    >
      {outfits && outfits.length === 0 && (
        <EmptyState icon={Sparkles} title="Aún no tienes outfits">
          Pulsa «Nuevo outfit» y elige prendas de tu armario para guardar la combinación.
        </EmptyState>
      )}
      {outfits && byId && outfits.length > 0 && (
        <ul className="grid grid-cols-2 gap-3">
          {outfits.map((o) => {
            const items = o.garmentIds.map((id) => byId.get(id)).filter((g): g is Garment => !!g);
            return (
              <li key={o.id}>
                <Link to={armarioPaths.outfit(o.id)} className="block active:opacity-70">
                  <OutfitCollage garments={items} />
                  <span className="mt-1.5 block truncate font-medium">{o.name}</span>
                  <span className="block text-xs text-muted">
                    {items.length} prenda{items.length === 1 ? '' : 's'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Screen>
  );
}

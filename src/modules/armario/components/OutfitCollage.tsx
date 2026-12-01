import type { Garment } from '../data/types';
import { GarmentPhoto } from './GarmentPhoto';
import { garmentLabel } from '../lib/label';

/**
 * Portada de un outfit sobre blanco: 1 prenda ocupa todo, 2 van lado a lado y 3-4 en 2×2
 * (con 3, la última centrada). Las fotos ya tienen fondo blanco, así que no hacen falta separadores.
 */
export function OutfitCollage({ garments }: { garments: Garment[] }) {
  const shown = garments.slice(0, 4);
  const photo = (g: Garment) => <GarmentPhoto key={g.id} photoId={g.photoId} alt={garmentLabel(g) || 'Prenda'} rounded={false} />;
  return (
    <div className="aspect-square overflow-hidden rounded-2xl bg-white">
      {shown.length <= 1 ? (
        shown.map(photo)
      ) : shown.length === 2 ? (
        <div className="grid h-full grid-cols-2 items-center">{shown.map(photo)}</div>
      ) : (
        <div className="grid grid-cols-2">
          {shown.map((g, i) => (
            <div key={g.id} className={shown.length === 3 && i === 2 ? 'col-span-2 mx-auto w-1/2' : ''}>
              {photo(g)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

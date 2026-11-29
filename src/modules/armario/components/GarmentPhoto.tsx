import { Shirt } from 'lucide-react';
import { usePhotoUrl } from '../data/hooks';

interface Props {
  photoId: string | null;
  alt: string;
  className?: string;
  /** false dentro de un collage (las esquinas las pone el contenedor). */
  rounded?: boolean;
}

/** Foto cuadrada de una prenda sobre blanco. Mientras carga (o sin foto), un icono. */
export function GarmentPhoto({ photoId, alt, className = '', rounded = true }: Props) {
  const { url, loading } = usePhotoUrl(photoId);
  return (
    <div className={`relative aspect-square overflow-hidden bg-white ${rounded ? 'rounded-xl' : ''} ${className}`}>
      {url ? (
        <img src={url} alt={alt} className="size-full object-contain" draggable={false} />
      ) : (
        <div className={`grid size-full place-items-center text-black/25 ${loading ? 'animate-pulse' : ''}`}>
          <Shirt className="size-1/3" aria-hidden />
          <span className="sr-only">{loading ? 'Cargando foto' : alt}</span>
        </div>
      )}
    </div>
  );
}

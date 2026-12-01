import { armarioRepo } from './hooks';
import { cleanPrice } from './dexieRepository';
import type { ArmarioExport, ClosetSection, Garment, Outfit } from './types';

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object';
const str = (x: unknown, max: number, fallback = '') => (typeof x === 'string' ? x.slice(0, max) : fallback);

/**
 * Comprobación del formato antes de sustituir los datos. Las fotos no van en la copia
 * (están en la nube): se guardan sus ids y se recuperan con la sesión iniciada.
 */
export function parseArmarioExport(data: unknown): ArmarioExport {
  if (!isObj(data)) throw new Error('Copia del Armario no válida');
  const { sections, garments, outfits } = data;
  if (!Array.isArray(sections) || !Array.isArray(garments) || !Array.isArray(outfits)) {
    throw new Error('Copia del Armario no válida: faltan secciones, prendas u outfits');
  }
  const okId = (r: unknown): r is Record<string, unknown> => isObj(r) && typeof r.id === 'string';
  if (![...sections, ...garments, ...outfits].every(okId)) throw new Error('Copia del Armario no válida: registro sin id');

  return {
    sections: sections.map((s) => ({
      ...(s as ClosetSection),
      name: str(s.name, 60, 'Sección') || 'Sección',
      order: typeof s.order === 'number' ? s.order : 0,
      archivedAt: (s.archivedAt as string | null) ?? null,
    })),
    garments: garments.map((g) => ({
      ...(g as Garment),
      sectionId: str(g.sectionId, 100),
      brand: str(g.brand, 60),
      size: str(g.size, 20),
      priceCents: cleanPrice(g.priceCents),
      photoId: typeof g.photoId === 'string' ? g.photoId : null,
      archivedAt: (g.archivedAt as string | null) ?? null,
    })),
    outfits: outfits.map((o) => ({
      ...(o as Outfit),
      name: str(o.name, 60, 'Outfit') || 'Outfit',
      garmentIds: Array.isArray(o.garmentIds) ? o.garmentIds.filter((x: unknown): x is string => typeof x === 'string') : [],
      archivedAt: (o.archivedAt as string | null) ?? null,
    })),
  };
}

export const armarioData = {
  exportData: () => armarioRepo.exportAll(),
  importData: (data: unknown) => armarioRepo.importAll(parseArmarioExport(data)),
  seed: () => armarioRepo.seed(),
};

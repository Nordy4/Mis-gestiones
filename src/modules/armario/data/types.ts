/** Sección del armario (Tejanos, Jerseys…). Editables: se añaden, renombran, ordenan y borran. */
export interface ClosetSection {
  id: string;
  name: string;
  order: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Prenda. La foto (fondo blanco, cuadrada) es un archivo de core/sync/files: aquí solo su id.
 * Marca, talla y precio son opcionales ('' / null). Las prendas antiguas pueden llevar además
 * `name` y `note` (sustituidos por estos campos): se conservan en el registro pero no se usan.
 */
export interface Garment {
  id: string;
  sectionId: string;
  photoId: string | null;
  brand: string;
  /** Texto libre: "M", "42", "32/34"… */
  size: string;
  /** Céntimos enteros (como el resto de importes de la app). */
  priceCents: number | null;
  /** Borrar = archivar: los outfits que la usaban la siguen mostrando como "ya no está". */
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Combinación de prendas guardada. */
export interface Outfit {
  id: string;
  name: string;
  /** En el orden en que se eligieron. Puede haber varias de la misma sección. */
  garmentIds: string[];
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GarmentInput {
  sectionId: string;
  photoId: string | null;
  brand: string;
  size: string;
  priceCents: number | null;
}

export interface OutfitInput {
  name: string;
  garmentIds: string[];
}

export interface ArmarioExport {
  sections: ClosetSection[];
  garments: Garment[];
  outfits: Outfit[];
}

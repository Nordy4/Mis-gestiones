/** Sección del armario (Tejanos, Jerseys…). Editables: se añaden, renombran, ordenan y borran. */
export interface ClosetSection {
  id: string;
  name: string;
  order: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Prenda. La foto (fondo blanco, cuadrada) es un archivo de core/sync/files: aquí solo su id. */
export interface Garment {
  id: string;
  sectionId: string;
  /** Opcional: "Tejano azul oscuro". Si está vacío se muestra solo la foto. */
  name: string;
  photoId: string | null;
  note: string;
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
  name: string;
  photoId: string | null;
  note: string;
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

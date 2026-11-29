import type { ArmarioExport, ClosetSection, Garment, GarmentInput, Outfit, OutfitInput } from './types';

/** Contrato de datos del Armario (sin Dexie). */
export interface ArmarioRepository {
  /** Secciones activas por `order`. */
  listSections(): Promise<ClosetSection[]>;
  addSection(name: string): Promise<ClosetSection>;
  renameSection(id: string, name: string): Promise<void>;
  /** Intercambia el orden con la sección de arriba (-1) o de abajo (+1). */
  moveSection(id: string, dir: -1 | 1): Promise<void>;
  /** Solo si no tiene prendas (lanza error si tiene). */
  archiveSection(id: string): Promise<void>;

  /** Prendas activas, las más nuevas primero. */
  listGarments(): Promise<Garment[]>;
  /** Todas, también las borradas (para mostrar outfits antiguos). */
  garmentsById(): Promise<Map<string, Garment>>;
  addGarment(input: GarmentInput): Promise<Garment>;
  updateGarment(id: string, input: GarmentInput): Promise<void>;
  archiveGarment(id: string): Promise<void>;

  listOutfits(): Promise<Outfit[]>;
  getOutfit(id: string): Promise<Outfit | undefined>;
  addOutfit(input: OutfitInput): Promise<Outfit>;
  updateOutfit(id: string, input: OutfitInput): Promise<void>;
  archiveOutfit(id: string): Promise<void>;

  seed(): Promise<void>;
  exportAll(): Promise<ArmarioExport>;
  importAll(data: ArmarioExport): Promise<void>;
}

import { useLiveQuery } from 'dexie-react-hooks';
import { dexieArmarioRepository } from './dexieRepository';
import type { ArmarioRepository } from './repository';

/**
 * Punto de entrada de datos para las pantallas del Armario.
 * Los hooks devuelven `undefined` mientras cargan.
 */
export const armarioRepo: ArmarioRepository = dexieArmarioRepository;

// Fotos: archivos compartidos del core (local + Supabase Storage).
export { saveFile as savePhoto, deleteFile as deletePhoto, useFileUrl as usePhotoUrl } from '@/core/sync/files';

export const useSections = () => useLiveQuery(() => armarioRepo.listSections(), []);
export const useGarments = () => useLiveQuery(() => armarioRepo.listGarments(), []);
export const useGarmentsById = () => useLiveQuery(() => armarioRepo.garmentsById(), []);
export const useOutfits = () => useLiveQuery(() => armarioRepo.listOutfits(), []);
/** `undefined` = cargando · `null` = no existe (o no hay id: outfit nuevo). */
export const useOutfit = (id: string | undefined) =>
  useLiveQuery(async () => (id ? ((await armarioRepo.getOutfit(id)) ?? null) : null), [id]);

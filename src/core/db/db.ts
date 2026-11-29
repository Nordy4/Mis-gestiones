import Dexie from 'dexie';

/**
 * Instancia única de IndexedDB. Aquí NO se declaran tablas: las declara
 * `setup.ts` juntando los esquemas de todos los módulos registrados.
 *
 * Solo deben importar este archivo las capas de datos (`modules/<x>/data/*`)
 * y el propio core. Las pantallas nunca usan Dexie directamente.
 */
export const db = new Dexie('mi-vida');

export interface MetaEntry {
  key: string;
  value: unknown;
}

/** Última versión sincronizada de cada registro: `<tabla>/<id>` → huella del contenido. */
export interface SyncShadowEntry {
  key: string;
  hash: string;
}

/**
 * Archivo binario (p. ej. foto de una prenda). Los registros de los módulos solo guardan su `id`;
 * el contenido vive aquí y en Supabase Storage (core/sync/files.ts). `uploaded`: 0 = falta subirlo.
 */
export interface StoredFile {
  id: string;
  blob: Blob;
  uploaded: 0 | 1;
  createdAt: string;
}

export const coreSchema = {
  core_meta: 'key',
  core_sync_shadow: 'key',
  core_files: 'id, uploaded',
};

export const metaTable = () => db.table<MetaEntry, string>('core_meta');
export const syncShadowTable = () => db.table<SyncShadowEntry, string>('core_sync_shadow');
export const filesTable = () => db.table<StoredFile, string>('core_files');

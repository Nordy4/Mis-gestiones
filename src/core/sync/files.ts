import { useEffect, useState } from 'react';
import { filesTable } from '@/core/db/db';
import { newId, nowIso } from '@/core/lib/ids';
import { supabase } from './client';

/**
 * Archivos de la app (fotos), "primero local" como el resto de datos:
 * - `saveFile` lo guarda en IndexedDB (`core_files`) y devuelve su id, que el módulo guarda en su registro.
 * - La sincronización (engine.ts) sube los pendientes al bucket privado `files` de Supabase Storage,
 *   en `<user_id>/<id>` (las políticas de storage.objects solo dejan tocar la carpeta propia).
 * - Si otro dispositivo pide un archivo que no tiene, `getFileBlob` lo descarga y lo deja en local.
 * No van en la copia de seguridad JSON (pesarían demasiado).
 */

const BUCKET = 'files';
const MAX_BYTES = 2 * 1024 * 1024;

const remotePath = (userId: string, id: string) => `${userId}/${id}`;

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Guarda un archivo en este dispositivo (se subirá en la próxima sincronización). */
export async function saveFile(blob: Blob): Promise<string> {
  if (blob.size > MAX_BYTES) throw new Error('La imagen es demasiado grande');
  const id = newId();
  await filesTable().add({ id, blob, uploaded: 0, createdAt: nowIso() });
  return id;
}

/** Borra un archivo de este dispositivo y, si hay sesión, de la nube (si falla, queda huérfano). */
export async function deleteFile(id: string): Promise<void> {
  await filesTable().delete(id);
  const userId = await currentUserId();
  if (userId) await supabase.storage.from(BUCKET).remove([remotePath(userId, id)]).catch(() => undefined);
}

/** Sube los archivos pendientes. La llama la sincronización con la sesión ya comprobada. */
export async function uploadPendingFiles(userId: string): Promise<number> {
  const pending = await filesTable().where('uploaded').equals(0).toArray();
  for (const f of pending) {
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(remotePath(userId, f.id), f.blob, { contentType: f.blob.type || 'image/webp', upsert: true });
    if (error) throw error;
    await filesTable().update(f.id, { uploaded: 1 });
  }
  return pending.length;
}

const downloading = new Map<string, Promise<Blob | null>>();

/** Contenido de un archivo: de este dispositivo o, si no está, de la nube (y lo guarda). */
export function getFileBlob(id: string): Promise<Blob | null> {
  const running = downloading.get(id);
  if (running) return running;
  const task = (async () => {
    const local = await filesTable().get(id);
    if (local) return local.blob;
    const userId = await currentUserId();
    if (!userId || !navigator.onLine) return null;
    const { data, error } = await supabase.storage.from(BUCKET).download(remotePath(userId, id));
    if (error || !data) return null;
    await filesTable().put({ id, blob: data, uploaded: 1, createdAt: nowIso() });
    return data;
  })().finally(() => downloading.delete(id));
  downloading.set(id, task);
  return task;
}

export type FileUrlState = { url: string | null; loading: boolean };

/** URL (`blob:`) para mostrar un archivo en un <img>. Se libera sola al desmontar. */
export function useFileUrl(id: string | null | undefined): FileUrlState {
  const [state, setState] = useState<FileUrlState>({ url: null, loading: !!id });

  useEffect(() => {
    if (!id) {
      setState({ url: null, loading: false });
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    setState({ url: null, loading: true });
    void getFileBlob(id).then((blob) => {
      if (cancelled) return;
      url = blob ? URL.createObjectURL(blob) : null;
      setState({ url, loading: false });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  return state;
}

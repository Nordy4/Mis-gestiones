import { useLiveQuery } from 'dexie-react-hooks';
import { metaTable } from '@/core/db/db';
import { supabase } from '@/core/sync/client';

/**
 * Notificaciones push (Web Push).
 *
 * - Este dispositivo se suscribe con la clave pública VAPID y guarda la suscripción en la tabla
 *   `push_subscriptions` de Supabase (con los temas activados y su zona horaria).
 * - La Edge Function `push-reminders` (la lanza pg_cron cada 15 min) decide qué mandar y cuándo.
 * - El service worker (public/push-sw.js) muestra la notificación y gestiona sus botones.
 * - Un tema (`NotificationTopic`) lo declara cada módulo en su `ModuleDefinition.notifications`.
 *
 * Necesita la PWA con service worker (build: `npm run build` / `preview`) y sesión iniciada.
 */

/** Clave pública VAPID. La privada solo está en los secretos de Supabase (VAPID_PRIVATE_KEY). */
export const VAPID_PUBLIC_KEY =
  'BHCa709mDhlEy_VU5Cy6Fw_Ln0Clk-Yrcd548DvjSWRp1DkqRYs84BGSCxlwSPCgSMSazkxDWHJOqbYzI5OIwcM';

const TOPICS_KEY = 'push:topics';
const TABLE = 'push_subscriptions';

export function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Registro del service worker, o null si no hay (p. ej. en `npm run dev`). */
async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

function base64UrlToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function bytesToBase64Url(buf: ArrayBuffer | null): string {
  if (!buf) return '';
  let s = '';
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Temas activados en este dispositivo. */
export async function enabledTopics(): Promise<string[]> {
  const value = (await metaTable().get(TOPICS_KEY))?.value;
  return Array.isArray(value) ? value.filter((t): t is string => typeof t === 'string') : [];
}

/** Hook: temas activados en este dispositivo (undefined mientras carga). */
export const useEnabledTopics = () => useLiveQuery(enabledTopics, []);

/** ¿Está activado este tema en este dispositivo y con permiso concedido? */
export async function topicActive(topic: string): Promise<boolean> {
  return pushSupported() && Notification.permission === 'granted' && (await enabledTopics()).includes(topic);
}

/** Guarda (o actualiza) la suscripción de este dispositivo en Supabase. */
async function saveSubscription(sub: PushSubscription, topics: string[]) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Inicia sesión (Ajustes → Sincronización) para recibir notificaciones.');
  const { error } = await supabase.from(TABLE).upsert(
    {
      endpoint: sub.endpoint,
      user_id: data.session.user.id,
      p256dh: bytesToBase64Url(sub.getKey('p256dh')),
      auth: bytesToBase64Url(sub.getKey('auth')),
      topics,
      time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'endpoint' },
  );
  if (error) throw new Error(`No se pudo guardar la suscripción: ${error.message}`);
}

/**
 * Activa o desactiva un tema en este dispositivo. Al activar el primero pide permiso y se
 * suscribe; al quitar el último, borra la suscripción.
 */
export async function setTopic(topic: string, on: boolean): Promise<void> {
  if (!pushSupported()) throw new Error('Este navegador no admite notificaciones push.');
  const reg = await registration();
  if (!reg) throw new Error('Las notificaciones solo funcionan en la app instalada (no en modo desarrollo).');

  const current = await enabledTopics();
  const topics = on ? [...new Set([...current, topic])] : current.filter((t) => t !== topic);

  if (topics.length === 0) {
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await supabase.from(TABLE).delete().eq('endpoint', sub.endpoint);
      await sub.unsubscribe();
    }
    await metaTable().put({ key: TOPICS_KEY, value: [] });
    return;
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Has bloqueado las notificaciones. Actívalas en los ajustes del navegador para Mi Vida.');
  }
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY) }));
  await saveSubscription(sub, topics);
  await metaTable().put({ key: TOPICS_KEY, value: topics });
}

/**
 * Al abrir la app: vuelve a guardar la suscripción (el navegador puede renovarla y cambiar el
 * endpoint; también la recrea si se borró en el servidor). Silencioso si falla.
 */
export async function refreshPushSubscription(): Promise<void> {
  try {
    const topics = await enabledTopics();
    if (!topics.length || !pushSupported() || Notification.permission !== 'granted') return;
    const reg = await registration();
    if (!reg) return;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(VAPID_PUBLIC_KEY) }));
    await saveSubscription(sub, topics);
  } catch (err) {
    console.warn('[push]', err);
  }
}

/** Pide al servidor que mande ya a este usuario el aviso que le tocaría (para probar). */
export async function sendTestPush(): Promise<number> {
  const { data, error } = await supabase.functions.invoke<{ sent: number }>('push-reminders', { body: { mode: 'test' } });
  if (error) throw new Error('No se pudo enviar la notificación de prueba.');
  return data?.sent ?? 0;
}

// ---------- Notificaciones locales (desde la app abierta) ----------

/** Datos que lleva cada notificación (los lee public/push-sw.js al tocarla). */
export interface AppNotificationData {
  /** Ruta de la app a abrir al tocarla, p. ej. '#/trabajo'. */
  url: string;
  /** Acción del botón (Trabajo: qué fichar). */
  kind?: string;
}

export interface AppNotification {
  tag: string;
  title: string;
  body: string;
  data: AppNotificationData;
  actions?: { action: string; title: string }[];
  /** Sin sonido ni vibración (p. ej. al actualizar una que ya estaba). */
  silent?: boolean;
}

/** Muestra (o sustituye, mismo `tag`) una notificación del service worker. */
export async function showAppNotification(n: AppNotification): Promise<void> {
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const reg = await registration();
  if (!reg) return;
  // `actions` no está en los tipos de TypeScript de NotificationOptions, pero sí en Chrome/Android.
  const options: NotificationOptions & { actions?: AppNotification['actions'] } = {
    body: n.body,
    tag: n.tag,
    data: n.data,
    actions: n.actions,
    silent: n.silent,
    icon: 'icons/pwa-192.png',
  };
  await reg.showNotification(n.title, options);
}

/** Cierra las notificaciones con ese `tag` que cumplan `filter` (todas si no se pasa). */
export async function closeAppNotifications(tag: string, filter?: (data: AppNotificationData) => boolean): Promise<void> {
  const reg = await registration();
  if (!reg) return;
  for (const n of await reg.getNotifications({ tag })) {
    if (!filter || filter((n.data ?? {}) as AppNotificationData)) n.close();
  }
}

/**
 * Al tocar una notificación con la app ya abierta, el service worker le pide que vaya a una ruta
 * (mensaje `mi-vida:navigate`). Con HashRouter basta con cambiar el hash.
 */
export function listenNotificationNavigation(): void {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const msg = event.data as { type?: string; url?: unknown } | null;
    if (msg?.type !== 'mi-vida:navigate' || typeof msg.url !== 'string' || !msg.url.startsWith('#/')) return;
    window.location.hash = msg.url.slice(1);
  });
}

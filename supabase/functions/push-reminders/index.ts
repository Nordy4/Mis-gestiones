// Mi Vida · Edge Function "push-reminders" (Supabase).
// Envía las notificaciones push de la app (Web Push con VAPID).
//
// Dos formas de llamarla (POST, JSON):
//  - { "mode": "cron" }: la llama pg_cron cada 5 min (job `push-reminders`, ver supabase/schema.sql)
//    con el token de Vault `push_cron_token` en Authorization. Manda los recordatorios que tocan.
//  - { "mode": "test" }: desde la app (Ajustes → Notificaciones → Probar), con la sesión del
//    usuario. Le manda ya el aviso de fichaje que le tocaría ahora (entrada o salida).
//
// Va SIN verificación JWT en la puerta (pg_cron no tiene JWT): la función comprueba ella misma el
// token del cron o la sesión del usuario (auth.getUser, rol `authenticated`).
//
// Secretos (Supabase → Edge Functions → Secrets): VAPID_PRIVATE_KEY (la pública está aquí abajo y
// en src/core/lib/notifications.ts). SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
//
// Trabajo: el horario se repite aquí (src/modules/trabajo/lib/schedule.ts). Si cambias uno, cambia el otro.

import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? 'https://qakodusxnrwkersrvgxt.supabase.co';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const VAPID_PUBLIC_KEY = 'BHCa709mDhlEy_VU5Cy6Fw_Ln0Clk-Yrcd548DvjSWRp1DkqRYs84BGSCxlwSPCgSMSazkxDWHJOqbYzI5OIwcM';
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const VAPID_SUBJECT = 'https://nordy4.github.io/Mis-gestiones/';

/**
 * Un aviso se puede mandar hasta esta cantidad de minutos después de su hora. pg_cron llama cada
 * 5 min y a veces la llamada falla (503 al arrancar la función): así la siguiente lo reintenta.
 * `push_sent` evita repetirlo una vez enviado.
 */
const LATE_WINDOW_MIN = 60;

const ALLOWED_ORIGINS = new Set([
  'https://nordy4.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
]);

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

interface Subscription {
  endpoint: string;
  user_id: string;
  p256dh: string;
  auth: string;
  topics: string[];
  time_zone: string;
}

interface Shift {
  date: string;
  startAt: string;
  endAt: string | null;
}

/** Lo que recibe el service worker (public/push-sw.js). */
interface PushPayload {
  topic: string;
  tag: string;
  kind?: 'entrada' | 'salida';
  title: string;
  body: string;
  url: string;
}

// ---------- Hora local ----------

interface LocalNow {
  date: string; // YYYY-MM-DD
  weekday: number; // 0 = domingo
  minutes: number; // minutos desde medianoche
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function validZone(tz: string): string {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return 'Europe/Madrid';
  }
}

function localNow(tz: string, now = new Date()): LocalNow {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAYS.indexOf(parts.weekday),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

const timeIn = (iso: string, tz: string) =>
  new Date(iso).toLocaleTimeString('es-ES', { timeZone: tz, hour: '2-digit', minute: '2-digit' });

// ---------- Trabajo ----------

/** Horario (igual que src/modules/trabajo/lib/schedule.ts): L–J 9–19, V 9–15. Minutos del día. */
function workSchedule(weekday: number): { start: number; end: number } | null {
  if (weekday >= 1 && weekday <= 4) return { start: 9 * 60, end: 19 * 60 };
  if (weekday === 5) return { start: 9 * 60, end: 15 * 60 };
  return null;
}

/** Tramos del usuario que importan ahora: los de hoy y el abierto (si lo hay). */
async function workState(userId: string, today: string): Promise<{ open: Shift | null; todayCount: number }> {
  const { data, error } = await admin
    .from('sync_records')
    .select('data')
    .eq('user_id', userId)
    .eq('tbl', 'trabajo_shifts')
    .eq('deleted', false)
    .or(`data->>date.eq.${today},data->>endAt.is.null`);
  if (error) throw error;
  const shifts = (data ?? []).map((r) => r.data as Shift).filter((s) => s && typeof s.startAt === 'string');
  return {
    open: shifts.find((s) => s.endAt === null) ?? null,
    todayCount: shifts.filter((s) => s.date === today).length,
  };
}

function entradaPayload(): PushPayload {
  return {
    topic: 'trabajo',
    tag: 'trabajo-fichar',
    kind: 'entrada',
    title: 'Hora de fichar la entrada',
    body: 'Empieza tu jornada. Pulsa «Fichar entrada» para registrarla.',
    url: '#/trabajo',
  };
}

function salidaPayload(open: Shift, tz: string): PushPayload {
  return {
    topic: 'trabajo',
    tag: 'trabajo-fichar',
    kind: 'salida',
    title: 'Hora de fichar la salida',
    body: `Estás dentro desde las ${timeIn(open.startAt, tz)}. Pulsa «Fichar salida» al acabar.`,
    url: '#/trabajo',
  };
}

/** ¿Ya se mandó este aviso (clave `trabajo:entrada:2026-12-18`) a este usuario? */
async function alreadySent(userId: string, key: string): Promise<boolean> {
  const { data, error } = await admin.from('push_sent').select('key').eq('user_id', userId).eq('key', key).maybeSingle();
  if (error) throw error;
  return data !== null;
}

interface Reminder {
  payload: PushPayload;
  /** Clave en push_sent (null en las pruebas: no se apuntan). */
  sentKey: string | null;
}

/**
 * Aviso de fichaje que toca para un usuario.
 * - cron: desde la hora de entrada (si hoy aún no ha fichado) o de salida (si sigue dentro) hasta
 *   LATE_WINDOW_MIN después, una sola vez al día cada uno.
 * - test: el que tocaría ahora mismo, sin mirar la hora.
 */
async function trabajoReminder(userId: string, tz: string, mode: 'cron' | 'test'): Promise<Reminder | null> {
  const now = localNow(tz);
  if (mode === 'test') {
    const { open } = await workState(userId, now.date);
    return { payload: open ? salidaPayload(open, tz) : entradaPayload(), sentKey: null };
  }
  const schedule = workSchedule(now.weekday);
  if (!schedule) return null;
  const due = (t: number) => t <= now.minutes && t > now.minutes - LATE_WINDOW_MIN;
  if (due(schedule.start)) {
    const sentKey = `trabajo:entrada:${now.date}`;
    if (await alreadySent(userId, sentKey)) return null;
    const { open, todayCount } = await workState(userId, now.date);
    return open || todayCount > 0 ? null : { payload: entradaPayload(), sentKey };
  }
  if (due(schedule.end)) {
    const sentKey = `trabajo:salida:${now.date}`;
    if (await alreadySent(userId, sentKey)) return null;
    // Sin tramo abierto: ya fichó la salida o no ha trabajado hoy (vacaciones, festivo).
    const { open } = await workState(userId, now.date);
    return open ? { payload: salidaPayload(open, tz), sentKey } : null;
  }
  return null;
}

// ---------- Envío ----------

async function send(sub: Subscription, payload: PushPayload): Promise<'ok' | 'gone' | 'error'> {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 4 * 3600, urgency: 'high', topic: payload.tag },
    );
    return 'ok';
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode;
    // 404/410: la suscripción ya no existe (app desinstalada, permiso quitado…).
    if (status === 404 || status === 410) return 'gone';
    console.error('[push]', status ?? '', (err as Error).message);
    return 'error';
  }
}

async function run(mode: 'cron' | 'test', userId?: string) {
  let q = admin.from('push_subscriptions').select('endpoint,user_id,p256dh,auth,topics,time_zone').contains('topics', ['trabajo']);
  if (userId) q = q.eq('user_id', userId);
  const { data, error } = await q;
  if (error) throw error;
  const subs = (data ?? []) as Subscription[];

  // Un cálculo por usuario y zona horaria (puede tener varios dispositivos).
  const cache = new Map<string, Promise<Reminder | null>>();
  // Avisos enviados al menos a un dispositivo: se apuntan en push_sent para no repetirlos.
  const delivered = new Map<string, { user_id: string; key: string }>();
  const result = { sent: 0, removed: 0, failed: 0, skipped: 0 };
  for (const sub of subs) {
    const tz = validZone(sub.time_zone);
    const key = `${sub.user_id}|${tz}`;
    if (!cache.has(key)) cache.set(key, trabajoReminder(sub.user_id, tz, mode));
    const reminder = await cache.get(key)!;
    if (!reminder) {
      result.skipped++;
      continue;
    }
    const outcome = await send(sub, reminder.payload);
    if (outcome === 'ok') {
      result.sent++;
      if (reminder.sentKey) delivered.set(`${sub.user_id}|${reminder.sentKey}`, { user_id: sub.user_id, key: reminder.sentKey });
    } else if (outcome === 'gone') {
      result.removed++;
      await admin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    } else result.failed++;
  }
  if (delivered.size) {
    const { error: sentError } = await admin.from('push_sent').upsert([...delivered.values()], { onConflict: 'user_id,key' });
    if (sentError) console.error('[push_sent]', sentError.message);
  }
  if (mode === 'cron') {
    // Limpieza: las marcas solo hacen falta el mismo día; se guardan una semana.
    await admin.from('push_sent').delete().lt('sent_at', new Date(Date.now() - 7 * 86_400_000).toISOString());
  }
  return result;
}

// ---------- HTTP ----------

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff',
  };
  if (ALLOWED_ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405);
  if (!SERVICE_KEY || !VAPID_PRIVATE_KEY) return json(req, { error: 'Faltan las claves de notificaciones en Supabase.' }, 503);

  let mode: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 1024) return json(req, { error: 'Petición demasiado grande' }, 413);
    mode = JSON.parse(raw || '{}').mode;
  } catch {
    return json(req, { error: 'Petición no válida' }, 400);
  }
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!token || token.length > 4096) return json(req, { error: 'No autorizado' }, 401);

  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

    if (mode === 'cron') {
      const { data: ok } = await admin.rpc('push_cron_token_ok', { p_token: token });
      if (ok !== true) return json(req, { error: 'No autorizado' }, 401);
      return json(req, await run('cron'));
    }

    if (mode === 'test') {
      const { data, error } = await admin.auth.getUser(token);
      if (error || !data.user || data.user.role !== 'authenticated') return json(req, { error: 'Inicia sesión' }, 401);
      return json(req, await run('test', data.user.id));
    }

    return json(req, { error: 'Petición no válida' }, 400);
  } catch (err) {
    console.error('[push-reminders]', err);
    return json(req, { error: 'No se pudieron enviar las notificaciones' }, 500);
  }
});

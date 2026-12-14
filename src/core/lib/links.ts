import { supabase } from '@/core/sync/client';

/** Datos de una página leídos por la Edge Function `link-preview` (supabase/functions). */
export interface LinkPreview {
  title: string | null;
  image: string | null;
  site: string;
  url: string;
}

/** Primer enlace http(s) dentro de un texto ("Mira esto https://amzn.eu/d/abc" → la URL). */
export function extractUrl(text: string | null | undefined): string | null {
  const match = text?.match(/https?:\/\/[^\s<>"']+/i);
  return match ? match[0].replace(/[),.;!?]+$/, '') : null;
}

/** ¿Es una URL http(s) válida? */
export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * La URL solo si es http(s); si no, null. Usar SIEMPRE antes de poner datos en `href` o `src`:
 * un `javascript:` guardado (copia importada, sincronización…) sería un XSS al tocar el enlace.
 */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 2048) return null;
  return isHttpUrl(value.trim()) ? value.trim() : null;
}

/**
 * ¿Es un enlace de Google Maps? (lo que da "Compartir" en la app de Maps: maps.app.goo.gl/…,
 * goo.gl/maps/…, google.es/maps/…, maps.google.com/…).
 */
export function isGoogleMapsUrl(value: string | null | undefined): boolean {
  const url = safeHttpUrl(value);
  if (!url) return false;
  const u = new URL(url);
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (host === 'maps.app.goo.gl') return true;
  if (host === 'goo.gl' && u.pathname.startsWith('/maps')) return true;
  if (/^maps\.google\.[a-z.]+$/.test(host)) return true;
  return /^google\.[a-z.]+$/.test(host) && u.pathname.startsWith('/maps');
}

/** "https://www.zara.com/es/..." → "zara.com" */
export function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Nombre aproximado a partir del enlace, para cuando la tienda no deja leer la página:
 * ".../bolso-solapa-p13405820.html" → "Bolso solapa". Null si no se saca nada legible.
 */
export function titleFromUrl(url: string): string | null {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    return null;
  }
  const segments = path.split('/').map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  // Fuera códigos de producto (p13405820, B0CHX1W1XY, 1227215001) y palabras de ruta.
  const isCode = (w: string) =>
    /\d{5,}/.test(w) || (/\d/.test(w) && /^[A-Z0-9]{8,}$/.test(w)) || /^(p|dp|gp|ref|prod|product|item)$/i.test(w);
  // El tramo con más palabras (las tiendas ponen el nombre en el "slug"); al menos dos, una de
  // ellas de 3+ letras (descarta "es_es", "ES/es"…).
  const words = segments
    .map((s) =>
      s
        .replace(/\.(html?|php|aspx?)$/i, '')
        .split(/[-_+.]+/)
        .filter((w) => w && !isCode(w)),
    )
    .filter((ws) => ws.length >= 2 && ws.some((w) => /\p{L}{3,}/u.test(w)))
    .sort((a, b) => b.length - a.length)[0];
  if (!words) return null;
  const text = words.join(' ').slice(0, 120);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Por qué no hay vista previa: sin sesión, sin conexión, la tienda la bloquea o falló. */
export type LinkPreviewFailure = 'auth' | 'offline' | 'blocked' | 'error';

export type LinkPreviewResult = { ok: true; preview: LinkPreview } | { ok: false; reason: LinkPreviewFailure };

/**
 * Nombre, imagen y tienda de una página. Necesita sesión iniciada (la función está en el
 * Supabase del usuario). Muchas tiendas grandes bloquean la lectura desde servidores
 * (anti-bots): entonces `reason: 'blocked'`.
 */
export async function fetchLinkPreview(url: string): Promise<LinkPreviewResult> {
  if (!isHttpUrl(url)) return { ok: false, reason: 'error' };
  if (!navigator.onLine) return { ok: false, reason: 'offline' };
  try {
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session) return { ok: false, reason: 'auth' };
    const { data, error } = await supabase.functions.invoke<LinkPreview & { error?: string; blocked?: boolean }>(
      'link-preview',
      { body: { url } },
    );
    if (error || !data || data.error) return { ok: false, reason: 'error' };
    if (data.blocked || (!data.title && !data.image)) return { ok: false, reason: 'blocked' };
    return { ok: true, preview: data };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

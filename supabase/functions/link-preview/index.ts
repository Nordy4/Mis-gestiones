// Mi Vida · Edge Function "link-preview" (Supabase).
// Recibe { url } y devuelve { title, image, site } leyendo el JSON-LD de producto (schema.org) y
// las etiquetas Open Graph de la página. `blocked: true` = la tienda no deja leerla (403/429 o
// página anti-bots); muchas tiendas grandes (Zara, H&M, El Corte Inglés…) lo hacen.
// Solo la pueden llamar usuarios con sesión (verificación JWT activada, la opción por defecto).
//
// Despliegue sin instalar nada: Supabase → Edge Functions → Deploy a new function → Via Editor,
// nombre "link-preview", pega este archivo entero y pulsa Deploy.
//
// Seguridad:
// - CORS solo para los orígenes de la app (no "*").
// - Anti-SSRF: solo http(s) públicos; se comprueba CADA redirección (máx. 5), no solo la final;
//   fuera localhost, IPs literales, puertos raros y dominios internos.
// - Límites: cuerpo de la petición ≤ 4 KB, URL ≤ 2048, respuesta leída ≤ 1,5 MB, 8 s, solo HTML.
// - Los errores no devuelven detalles internos.

const ALLOWED_ORIGINS = new Set([
  'https://nordy4.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
]);

const MAX_BYTES = 1_500_000;
const MAX_REQUEST_BYTES = 4096;
const MAX_URL_LENGTH = 2048;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 8000;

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

/** Solo páginas públicas http(s) en puertos web: nada de localhost, IPs ni dominios internos. */
function isAllowed(u: URL): boolean {
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  if (u.username || u.password) return false;
  if (u.port && u.port !== '80' && u.port !== '443') return false;
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!h.includes('.')) return false; // nombres sin dominio (intranet)
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|arpa)$/.test(h)) return false;
  if (/^[\d.]+$/.test(h) || h.includes(':') || h.startsWith('[')) return false; // IPs literales (v4/v6)
  if (/^0x[0-9a-f]+$/i.test(h) || /^\d+$/.test(h)) return false; // IPs en hexadecimal/decimal
  return true;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10ffff)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Valor de <meta property|name="key" content="..."> (en cualquier orden de atributos). */
function meta(html: string, key: string): string | null {
  const tags = html.match(/<meta\b[^>]{0,2000}>/gi) ?? [];
  for (const tag of tags) {
    const name = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1];
    if (name?.toLowerCase() !== key) continue;
    const content = tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/\bcontent\s*=\s*'([^']*)'/i)?.[1];
    if (content) return decodeEntities(content);
  }
  return null;
}

/** Primera URL http(s) válida de un valor de imagen JSON-LD (texto, lista u objeto ImageObject). */
function ldImage(value: unknown): string | null {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    for (const v of value) {
      const found = ldImage(v);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    return ldImage(o.contentUrl ?? o.url);
  }
  return null;
}

/**
 * Nombre e imagen del primer `Product` de los bloques JSON-LD (schema.org). Muchas tiendas lo
 * ponen aunque sus etiquetas Open Graph sean genéricas (o no existan).
 */
function ldProduct(html: string): { name: string | null; image: string | null } {
  const blocks = html.match(/<script\b[^>]*application\/ld\+json[^>]*>[\s\S]{0,200000}?<\/script>/gi) ?? [];
  for (const block of blocks.slice(0, 20)) {
    const raw = block.replace(/^<script\b[^>]*>/i, '').replace(/<\/script>$/i, '');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      continue;
    }
    // Recorre arrays y @graph buscando @type "Product" (o ["Product", …]).
    const queue: unknown[] = [parsed];
    for (let i = 0; i < queue.length && i < 200; i++) {
      const node = queue[i];
      if (Array.isArray(node)) {
        queue.push(...node);
        continue;
      }
      if (!node || typeof node !== 'object') continue;
      const o = node as Record<string, unknown>;
      const type = o['@type'];
      const isProduct = type === 'Product' || (Array.isArray(type) && type.includes('Product'));
      if (isProduct) {
        const name = typeof o.name === 'string' ? decodeEntities(o.name) : null;
        return { name: name || null, image: ldImage(o.image) };
      }
      if (o['@graph']) queue.push(o['@graph']);
    }
  }
  return { name: null, image: null };
}

/** ¿Es una página de comprobación anti-bots (Akamai, Cloudflare…) en vez del producto? */
function isBotWall(html: string, title: string | null): boolean {
  if (/bm-verify=|cf-chl-|challenge-platform/i.test(html.slice(0, 20000))) return true;
  // Páginas pequeñas con captcha (una ficha de producto real pesa mucho más; así no confundimos
  // una tienda que solo carga reCAPTCHA en su formulario de acceso).
  if (html.length < 30000 && /captcha|\/interstitial\//i.test(html)) return true;
  return !!title && /^(access denied|just a moment|attention required|robot check|are you a robot)/i.test(title);
}

/** Descarga siguiendo redirecciones a mano para validar cada salto. */
async function safeFetch(start: URL): Promise<{ res: Response; url: URL }> {
  let url = start;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    if (!isAllowed(url)) throw new Error('blocked');
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'es-ES,es;q=0.9',
      },
    });
    const location = res.headers.get('Location');
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel().catch(() => {});
      url = new URL(location, url);
      continue;
    }
    return { res, url };
  }
  throw new Error('too-many-redirects');
}

/**
 * ¿Llama un usuario con sesión? Supabase ya ha verificado la firma del JWT (verify_jwt), pero
 * también acepta la clave "anon" (pública): exigimos rol `authenticated` para que nadie use la
 * función como proxy anónimo.
 */
function isSignedIn(req: Request): boolean {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const part = token.split('.')[1];
  if (!part) return false;
  try {
    const payload = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return payload?.role === 'authenticated' && typeof payload?.sub === 'string';
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Método no permitido' }, 405);
  if (!isSignedIn(req)) return json(req, { error: 'Inicia sesión' }, 401);

  let target: URL;
  try {
    const raw = await req.text();
    if (raw.length > MAX_REQUEST_BYTES) return json(req, { error: 'Petición demasiado grande' }, 413);
    const { url } = JSON.parse(raw);
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH) throw new Error('bad');
    target = new URL(url);
  } catch {
    return json(req, { error: 'URL no válida' }, 400);
  }
  if (!isAllowed(target)) return json(req, { error: 'URL no permitida' }, 400);

  try {
    const { res, url: finalUrl } = await safeFetch(target);
    const type = res.headers.get('Content-Type') ?? '';
    const host = finalUrl.hostname.replace(/^www\d?\./, '');
    // La tienda no deja leer la página (403, 429…): no rellenar con el título de la página de error.
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return json(req, { title: null, image: null, site: host, url: finalUrl.href, blocked: true });
    }
    if (!/text\/html|application\/xhtml/i.test(type)) {
      await res.body?.cancel().catch(() => {});
      return json(req, { title: null, image: null, site: host, url: finalUrl.href });
    }

    // Lee como mucho MAX_BYTES. Si el <head> ya trae og:image paramos ahí; si no, seguimos leyendo
    // porque el JSON-LD del producto suele estar en el <body>.
    const reader = res.body?.getReader();
    const decoder = new TextDecoder();
    let html = '';
    let headChecked = false;
    while (reader && html.length < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
      if (!headChecked) {
        const end = html.search(/<\/head>/i);
        if (end >= 0) {
          headChecked = true;
          if (/og:image/i.test(html.slice(0, end))) break;
        }
      }
    }
    await reader?.cancel().catch(() => {});
    html = html.slice(0, MAX_BYTES);

    const titleTag = html.match(/<title[^>]*>([^<]{0,1000})<\/title>/i)?.[1];
    const pageTitle = titleTag ? decodeEntities(titleTag) : null;
    if (isBotWall(html, pageTitle)) {
      return json(req, { title: null, image: null, site: host, url: finalUrl.href, blocked: true });
    }
    const product = ldProduct(html);
    const rawTitle = product.name ?? meta(html, 'og:title') ?? meta(html, 'twitter:title') ?? pageTitle;
    let image =
      meta(html, 'og:image:secure_url') ?? meta(html, 'og:image') ?? product.image ?? meta(html, 'twitter:image');
    if (image) {
      try {
        const u = new URL(image, finalUrl);
        image = (u.protocol === 'https:' || u.protocol === 'http:') && u.href.length <= MAX_URL_LENGTH ? u.href : null;
      } catch {
        image = null;
      }
    }
    const site = (meta(html, 'og:site_name') ?? finalUrl.hostname.replace(/^www\./, '')).slice(0, 100);

    return json(req, { title: rawTitle?.slice(0, 300) || null, image, site, url: finalUrl.href });
  } catch {
    return json(req, { error: 'No se pudo leer la página' }, 502);
  }
});

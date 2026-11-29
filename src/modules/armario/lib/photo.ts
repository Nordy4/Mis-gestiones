import type { BgRequest, BgResponse } from './bgWorker';

/**
 * Foto de prenda → imagen cuadrada con fondo blanco y la prenda centrada.
 *
 * Quitar el fondo se hace EN EL MÓVIL con @imgly/background-removal (modelo IS-Net en
 * WebAssembly), dentro de un Web Worker (bgWorker.ts explica por qué). La primera vez descarga
 * el modelo (~40 MB) de staticimgly.com; el service worker lo guarda en caché
 * (vite.config.ts → runtimeCaching), así que después funciona sin conexión.
 * Licencia de la librería: AGPL-3.0 (uso personal, con el código en el repo).
 */

let worker: Worker | null = null;
let nextId = 0;

function removeBackgroundInWorker(
  blob: Blob,
  onProgress: (key: string, current: number, total: number) => void,
): Promise<Blob> {
  worker ??= new Worker(new URL('./bgWorker.ts', import.meta.url), { type: 'module', name: 'bgWorker' });
  const w = worker;
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const onMessage = (e: MessageEvent<BgResponse>) => {
      const msg = e.data;
      if (msg.id !== id) return;
      if (msg.type === 'progress') return onProgress(msg.key, msg.current, msg.total);
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      if (msg.type === 'done') resolve(msg.blob);
      else reject(new Error(msg.message));
    };
    const onError = (e: ErrorEvent) => {
      w.removeEventListener('message', onMessage);
      w.removeEventListener('error', onError);
      worker = null; // el worker no arrancó: se reintenta con uno nuevo la próxima vez
      reject(new Error(e.message || 'No se pudo cargar la IA'));
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', onError);
    w.postMessage({ id, blob } satisfies BgRequest);
  });
}

/** Lado de la imagen final, en px. */
const OUT = 800;
/** Lado máximo de la foto que se pasa al modelo (más grande = más lento y casi igual). */
const MODEL_INPUT = 1024;
/** Margen alrededor de la prenda, en fracción del lado. */
const PADDING = 0.07;

export type PhotoStep = { label: string; ratio?: number };

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('El navegador no puede procesar imágenes');
  return { c, ctx };
}

function toBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo guardar la imagen'))), type, quality),
  );
}

/** WebP si el navegador sabe codificarlo (Android sí); si no, JPEG. */
async function encode(c: HTMLCanvasElement): Promise<Blob> {
  const webp = await toBlob(c, 'image/webp', 0.85);
  return webp.type === 'image/webp' ? webp : toBlob(c, 'image/jpeg', 0.88);
}

/** Abre la foto respetando la orientación EXIF y la reduce a `max` px de lado. */
async function loadScaled(file: Blob, max: number) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const { c, ctx } = canvas(Math.round(bmp.width * scale), Math.round(bmp.height * scale));
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Dibuja `src` (o su recorte `box`) centrado en un cuadrado blanco de OUT px. */
function onWhiteSquare(src: CanvasImageSource, box: { x: number; y: number; w: number; h: number }, padding: number) {
  const { c, ctx } = canvas(OUT, OUT);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, OUT, OUT);
  const inner = OUT * (1 - 2 * padding);
  const scale = inner / Math.max(box.w, box.h);
  const w = box.w * scale;
  const h = box.h * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, box.x, box.y, box.w, box.h, (OUT - w) / 2, (OUT - h) / 2, w, h);
  return c;
}

/** Rectángulo que ocupa la prenda (píxeles con alfa visible). Null si casi no hay nada. */
function alphaBounds(c: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 40) {
        count++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (count < width * height * 0.01) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/** Sin quitar el fondo: recorte cuadrado del centro. */
export async function squarePhoto(file: Blob): Promise<Blob> {
  const src = await loadScaled(file, OUT * 2);
  const side = Math.min(src.width, src.height);
  return encode(onWhiteSquare(src, { x: (src.width - side) / 2, y: (src.height - side) / 2, w: side, h: side }, 0));
}

/** Quita el fondo, recorta la prenda y la pone sobre blanco. Lanza error si no lo consigue. */
export async function whiteBackgroundPhoto(file: Blob, onStep?: (step: PhotoStep) => void): Promise<Blob> {
  onStep?.({ label: 'Preparando la foto…' });
  const input = await toBlob(await loadScaled(file, MODEL_INPUT), 'image/png');

  onStep?.({ label: 'Cargando la IA…' });
  const cutout = await removeBackgroundInWorker(input, (key, current, total) => {
    if (key.startsWith('fetch:') && total > 0) {
      onStep?.({ label: 'Descargando la IA (solo la primera vez)…', ratio: current / total });
    } else if (key.startsWith('compute')) {
      onStep?.({ label: 'Quitando el fondo…' });
    }
  });

  onStep?.({ label: 'Quitando el fondo…' });
  const bmp = await createImageBitmap(cutout);
  const { c, ctx } = canvas(bmp.width, bmp.height);
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const box = alphaBounds(c, ctx);
  if (!box) throw new Error('No he encontrado la prenda en la foto');
  return encode(onWhiteSquare(c, box, PADDING));
}

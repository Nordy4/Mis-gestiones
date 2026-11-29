/**
 * Web Worker que quita el fondo con @imgly/background-removal.
 *
 * Va en un worker porque la librería (ndarray) usa `new Function` y su motor ONNX carga
 * WebAssembly desde blob:. Un worker no hereda la CSP <meta> de la página (la suya llega en su
 * propia respuesta: ninguna en GitHub Pages, la de vercel.json para /assets/bgWorker-*), así que
 * la app mantiene su CSP estricta y esto queda encerrado aquí, sin acceso al DOM ni a la BD.
 * De paso, la interfaz no se congela mientras procesa.
 */
import { removeBackground } from '@imgly/background-removal';

export type BgRequest = { id: number; blob: Blob };
export type BgResponse =
  | { id: number; type: 'progress'; key: string; current: number; total: number }
  | { id: number; type: 'done'; blob: Blob }
  | { id: number; type: 'error'; message: string };

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<BgRequest>) => void) | null;
  postMessage(msg: BgResponse): void;
};

ctx.onmessage = async (e) => {
  const { id, blob } = e.data;
  try {
    const out = await removeBackground(blob, {
      // CPU: con WebGPU el modelo cuantizado no fue más rápido en las pruebas y descarga 23 MB más.
      device: 'cpu',
      model: 'isnet_quint8',
      output: { format: 'image/png' },
      progress: (key: string, current: number, total: number) => ctx.postMessage({ id, type: 'progress', key, current, total }),
    });
    ctx.postMessage({ id, type: 'done', blob: out });
  } catch (err) {
    ctx.postMessage({ id, type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};

import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Servidor de la app: datos, sesión, fotos (Storage) y Edge Functions. */
const SUPABASE_ORIGIN = 'https://qakodusxnrwkersrvgxt.supabase.co';

/**
 * Content-Security-Policy. GitHub Pages no deja poner cabeceras, así que va como <meta> en el
 * build (en desarrollo no, porque Vite usa scripts en línea y websockets). Vercel la envía además
 * como cabecera (vercel.json), donde también puede llevar frame-ancestors.
 * - script-src 'self': solo los scripts de la app (el build no tiene scripts en línea).
 * - img-src https:: fotos de productos de cualquier tienda (módulo Compras).
 * - style-src 'unsafe-inline': estilos en línea de React/Recharts (no ejecutan código).
 * El worker de quitar fondos del Armario (modules/armario/lib/bgWorker.ts) no hereda esta <meta>:
 * descarga el modelo de staticimgly.com y necesita eval/WebAssembly. En Vercel lleva su propia
 * CSP (vercel.json → /assets/bgWorker-*).
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  `connect-src 'self' ${SUPABASE_ORIGIN}`,
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

// base './' + HashRouter: el mismo build funciona en Vercel, GitHub Pages
// (en cualquier subcarpeta) o cualquier hosting estático, sin redirecciones.
export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? 'dev'),
  },
  resolve: {
    alias: [
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      // @imgly/background-removal usa la API de zod 3. package.json fuerza zod ≥ 4.6.6 (aviso de
      // seguridad en las anteriores), que trae esa API en `zod/v3`.
      { find: /^zod$/, replacement: 'zod/v3' },
    ],
  },
  // Workers como módulos ES (el de quitar fondos hace imports dinámicos).
  worker: { format: 'es' },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'mi-vida-security-meta',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' },
        { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head-prepend' },
      ],
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Mi Vida',
        short_name: 'Mi Vida',
        description: 'Hub personal con un módulo por cada área de mi vida.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#141418',
        theme_color: '#141418',
        // Aparece en el menú Compartir de Android (con la app instalada). Ver core/lib/shareTarget.ts.
        share_target: {
          action: './',
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
        icons: [
          { src: 'icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        // Versión WebGPU del motor ONNX: el Armario usa la de CPU (más fiable en Android).
        globIgnores: ['**/ort.webgpu*'],
        navigateFallback: 'index.html',
        // Notificaciones push: recibir y gestionar los botones (public/push-sw.js).
        importScripts: ['push-sw.js'],
        // El modelo de quitar fondos (~40 MB) se descarga la primera vez y se guarda aquí:
        // así el Armario quita fondos sin conexión. Los archivos llevan versión en la URL.
        runtimeCaching: [
          {
            // Regex y no función: Workbox la copia como texto al sw.js.
            urlPattern: /^https:\/\/staticimgly\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'armario-ia',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 60, maxAgeSeconds: 365 * 24 * 3600 },
            },
          },
        ],
      },
    }),
  ],
});

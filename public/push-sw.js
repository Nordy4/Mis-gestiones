/*
 * Mi Vida · notificaciones push en el service worker.
 * El sw.js lo genera Workbox (vite-plugin-pwa) y carga este archivo con importScripts
 * (vite.config.ts → workbox.importScripts). Va tal cual, sin compilar: JavaScript plano.
 *
 * Mensaje que manda la Edge Function push-reminders (JSON):
 *   { topic, tag, kind?: 'entrada' | 'salida', title, body, url: '#/…' }
 * Con `kind` (Trabajo), la notificación lleva el botón «Fichar entrada» o «Fichar salida», que
 * abre la app en #/trabajo?fichar=<kind> (la pantalla Fichar hace el resto).
 */

const ACTION_LABEL = { entrada: 'Fichar entrada', salida: 'Fichar salida' };

self.addEventListener('push', (event) => {
  let msg = {};
  try {
    msg = event.data ? event.data.json() : {};
  } catch {
    msg = { title: 'Mi Vida', body: event.data ? event.data.text() : '' };
  }
  const kind = msg.kind === 'entrada' || msg.kind === 'salida' ? msg.kind : undefined;
  const url = typeof msg.url === 'string' && msg.url.startsWith('#/') ? msg.url : '#/';

  event.waitUntil(
    self.registration.showNotification(String(msg.title || 'Mi Vida'), {
      body: String(msg.body || ''),
      tag: String(msg.tag || 'mi-vida'),
      // Mismo tag que la anterior: la sustituye, pero vuelve a sonar.
      renotify: true,
      icon: 'icons/pwa-192.png',
      data: { url, kind },
      actions: kind ? [{ action: 'fichar', title: ACTION_LABEL[kind] }] : [],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = notification.data || {};
  notification.close();

  let url = typeof data.url === 'string' && data.url.startsWith('#/') ? data.url : '#/';
  if (event.action === 'fichar' && (data.kind === 'entrada' || data.kind === 'salida')) {
    url = '#/trabajo?fichar=' + data.kind;
  }

  event.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const client = windows.find((c) => c.url.startsWith(scope));
      if (client) {
        // App ya abierta: la trae al frente y le pide que cambie de ruta (core/lib/notifications.ts).
        await client.focus();
        client.postMessage({ type: 'mi-vida:navigate', url });
        return;
      }
      await self.clients.openWindow(new URL(url, scope).href);
    })(),
  );
});

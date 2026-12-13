const CACHE_NAME = 'industrias-wert-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Recepción de Notificaciones Push en segundo plano
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Industrias Wert',
    body: 'Tienes una nueva actualización operativa en tu cuenta.',
    url: '/notificaciones'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: '/icon-192.svg',
    badge: '/icon-192.svg',
    vibrate: [200, 100, 200],
    tag: payload.tag || 'wert-alerta',
    renotify: true,
    data: {
      url: payload.url || '/notificaciones'
    }
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

// Al tocar la notificación, abrir o enfocar la app en la ruta indicada
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/notificaciones';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
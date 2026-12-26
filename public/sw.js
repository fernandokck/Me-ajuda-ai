const CACHE_NAME = 'me-ajuda-ai-v6';
const SHELL = '/index.html';
const STATIC_ASSETS = ['/manifest.webmanifest', '/favicon.svg', '/icons/icon.svg'];
const NAVIGATION_TIMEOUT = 4000;

/**
 * Stores the page together with the build files it asks for. Their names change on every
 * release, so a page saved without them opens blank.
 */
async function saveShell(response) {
  const html = await response.clone().text();
  const files = [...new Set(html.match(/\/assets\/[^"']+/g) || [])];
  const cache = await caches.open(CACHE_NAME);
  const missing = [];
  for (const file of files) if (!(await cache.match(file))) missing.push(file);
  await cache.addAll(missing);
  await cache.put(SHELL, response);

  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/assets/') && !files.includes(pathname)) await cache.delete(request);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(STATIC_ASSETS);
      await saveShell(await fetch('/', { cache: 'no-store' }));
    })()
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

/** Always the latest page; the saved one covers no connection or a very slow one. */
async function openPage(event) {
  const saved = await caches.match(SHELL);
  const network = fetch(event.request).then((response) => {
    if (response.ok) event.waitUntil(saveShell(response.clone()).catch(() => {}));
    return response;
  });
  if (!saved) return network;
  const timeout = new Promise((resolve) => setTimeout(resolve, NAVIGATION_TIMEOUT, saved));
  return Promise.race([network.then((r) => (r.ok ? r : saved)).catch(() => saved), timeout]);
}

async function openFile(event) {
  const cached = await caches.match(event.request);
  const isBuildFile = new URL(event.request.url).pathname.startsWith('/assets/');
  if (cached && isBuildFile) return cached;

  const network = fetch(event.request).then(async (response) => {
    if (response.status === 200 && response.type === 'basic') {
      const copy = response.clone();
      const cache = await caches.open(CACHE_NAME);
      await cache.put(event.request, copy);
    }
    return response;
  });
  if (!cached) return network;
  event.waitUntil(network.catch(() => {}));
  return cached;
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(event.request.mode === 'navigate' ? openPage(event) : openFile(event));
});

/* Bill reminders sent by the Edge Function "lembretes-contas" */
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data?.json() || {};
  } catch {
    /* unreadable message: show the default text, the browser requires a notification */
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Me ajuda aí', {
      body: message.body || 'Você tem contas para vencer.',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: message.tag || 'contas',
      lang: 'pt-BR',
      data: { url: message.url || '/' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => new URL(w.url).origin === url.origin);
      return open ? open.focus() : self.clients.openWindow(url.href);
    })
  );
});

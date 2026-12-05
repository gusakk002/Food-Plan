const CACHE_NAME = 'food-plan-shell-v3.7.0-universe-pack-1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/kitchen3d.js',
  '/assets/textures/wood-honey.jpg',
  '/assets/textures/wood-smoked.jpg',
  '/assets/textures/wood-white.jpg',
  '/assets/textures/marble-carrara.jpg',
  '/assets/textures/marble-forest.jpg',
  '/assets/textures/granite-obsidian.jpg',
  '/assets/textures/terrazzo-sand.jpg',
  '/assets/textures/terrazzo-charcoal.jpg',
  '/assets/textures/tile-sage.jpg',
  '/assets/textures/tile-terracotta.jpg',
  '/assets/textures/linen-ocean.jpg',
  '/assets/textures/concrete-sand.jpg',
  '/assets/textures/oak-floor.jpg',
  '/assets/textures/sage-cabinet.jpg',
  '/assets/textures/cream-quartz.jpg',
  '/assets/textures/sage-backsplash.jpg',
  '/assets/textures/brushed-steel.jpg',
  '/assets/textures/warm-plaster.jpg',
  '/assets/textures/maple-butcher-block.jpg',
  '/assets/textures/charcoal-stone.jpg',
  '/assets/textures/sage-linen.jpg',
  '/assets/textures/warm-ceramic.jpg',
  '/assets/textures/walnut-grain.jpg',
  '/assets/textures/veined-marble.jpg',
  '/assets/textures/light-terrazzo.jpg',
  '/assets/textures/brushed-copper.jpg',
  '/assets/textures/subway-tile.jpg',
  '/assets/textures/natural-linen.jpg',
  '/assets/textures/dark-granite.jpg',
  '/assets/textures/sage-ceramic.jpg',
  '/assets/textures/chalk-concrete.jpg',
  '/assets/textures/pale-ash-wood.jpg',
  '/assets/textures/woven-jute.jpg',
  '/assets/textures/speckled-stoneware.jpg',
  '/assets/textures/deep-sage-lacquer.jpg',
  '/assets/textures/blush-limestone.jpg',
  '/assets/recipes/creamy-tomato-pasta.webp',
  '/assets/recipes/herb-salmon-potatoes.webp',
  '/assets/recipes/chickpea-wraps.webp',
  '/assets/recipes/tomato-penne.webp',
  '/assets/recipes/berry-pancakes.webp',
  '/assets/chef/chef-avatar.webp',
  '/assets/recipes/seasonal/chicken-rice-bowl.webp',
  '/assets/recipes/seasonal/vegetable-quesadillas.webp',
  '/assets/recipes/seasonal/apple-oat-muffins.webp',
  '/assets/recipes/seasonal/broccoli-cheddar-soup.webp',
  '/assets/recipes/seasonal/chickpea-couscous.webp',
  '/assets/recipes/seasonal/tofu-vegetable-noodles.webp',
  '/assets/recipes/seasonal/spinach-potato-frittata.webp',
  '/assets/recipes/seasonal/berry-banana-oats.webp',
  '/assets/recipes/seasonal/sweetcorn-fritters.webp',
  '/price-import-template.json',
  '/sample-receipts.json',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Never cache API responses or non-GET requests: account data must stay online and fresh.
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put('/', copy));
        return response;
      }).catch(() => caches.match('/') || caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      const network = fetch(request).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text?.() || 'You have a Food Plan update.' }; }
  const title = String(payload.title || 'Food Plan update').slice(0, 100);
  const body = String(payload.body || 'Your family plan has changed.').slice(0, 180);
  event.waitUntil(self.registration.showNotification(title, {
    body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png',
    tag: String(payload.tag || 'food-plan-update').slice(0, 80),
    data: { url: typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/' }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/', self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const existing = list.find(client => client.url.startsWith(self.location.origin));
    if (existing) { existing.navigate(target); return existing.focus(); }
    return clients.openWindow(target);
  }));
});

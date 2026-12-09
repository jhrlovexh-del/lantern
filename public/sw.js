// Hosts cap each file at 25 MiB, so the big weights and the wasm runtime are
// stored as parts. This worker joins them into one response with a real
// Content-Length, which the model loader needs to report progress.
let mapPromise = null;

function chunkMap() {
  if (!mapPromise) {
    mapPromise = fetch('/models/chunks.json', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}));
  }
  return mapPromise;
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.method !== 'GET') return;
  event.respondWith(serve(url));
});

async function serve(url) {
  const map = await chunkMap();
  const entry = map[url.pathname];
  if (!entry) return fetch(url.href);

  const parts = Array.isArray(entry) ? entry : entry.parts;
  const buffers = await Promise.all(
    parts.map(async (part) => {
      const response = await fetch(part);
      if (!response.ok) throw new Error(`Missing part ${part}`);
      return response.arrayBuffer();
    }),
  );

  const type = url.pathname.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
  const total = buffers.reduce((sum, buffer) => sum + buffer.byteLength, 0);
  return new Response(new Blob(buffers, { type }), {
    headers: { 'Content-Type': type, 'Content-Length': String(total) },
  });
}

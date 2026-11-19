const CACHE_NAME = 'habinexo-v1'

const STATIC_ASSETS = [
  '/',
  '/login',
  '/manifest.json',
]

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS)
    })
  )
  self.skipWaiting()
})

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => (name.startsWith("habinexo-") || name.startsWith("edificio-app-")) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    })
  )
  self.clients.claim()
})

// Fetch event - network first, fallback to cache
self.addEventListener('fetch', (event) => {
  const { request } = event

  const url = new URL(request.url)
  if (url.origin !== self.location.origin || !STATIC_ASSETS.includes(url.pathname) || url.search) return

  // Skip non-GET requests
  if (request.method !== 'GET') return

  // Skip API routes - always go to network
  if (request.url.includes('/api/')) return

  // Skip next.js internal routes
  if (request.url.includes('/_next/')) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        // Clone and cache successful responses
        if (response.ok && !response.redirected) {
          const responseClone = response.clone()
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone)
          })
        }
        return response
      })
      .catch(() => {
        // Fallback to cache when offline
        return caches.match(request).then((cachedResponse) => {
          return cachedResponse || new Response('Offline', { status: 503 })
        })
      })
  )
})

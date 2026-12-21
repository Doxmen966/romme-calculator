/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true" />
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { immutable, assets, prerendered } from '$app/manifest';
import { version } from '$app/env';

declare const self: ServiceWorkerGlobalScope;

const CACHE_NAME = `romme-cache-${version}`;
// App-Hülle (gebaute JS/CSS-Bundles + statische Dateien). Seiten selbst gehören nicht dazu, sonst
// zeigt die App veraltete Spielstände.
const PRECACHE_URLS = [
	...immutable.map((f) => f.path),
	...assets.map((f) => f.path),
	...prerendered.map((f) => f.path)
];

self.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE_NAME);
			await cache.addAll(PRECACHE_URLS);
			await self.skipWaiting();
		})()
	);
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
			await self.clients.claim();
		})()
	);
});

self.addEventListener('fetch', (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (request.method !== 'GET' || url.origin !== self.location.origin) return;

	if (PRECACHE_URLS.includes(url.pathname)) {
		event.respondWith(
			caches
				.open(CACHE_NAME)
				.then(async (cache) => (await cache.match(url.pathname)) ?? fetch(request))
		);
	} else if (request.mode === 'navigate' && !url.pathname.startsWith('/settings/backup')) {
		// Immer den aktuellen Stand laden; nur ohne Verbindung den zuletzt gesehenen zeigen.
		event.respondWith(
			(async () => {
				const cache = await caches.open(CACHE_NAME);
				try {
					const response = await fetch(request);
					if (response.ok && !response.redirected) await cache.put(request, response.clone());
					return response;
				} catch (err) {
					const cached = await cache.match(request);
					if (cached) return cached;
					throw err;
				}
			})()
		);
	}
});

import type { Handle } from '@sveltejs/kit/hooks';
// Öffnet und aktualisiert die Datenbank schon beim Serverstart, nicht erst beim ersten Aufruf.
import '#lib/server/db/index.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF-Schutz: Änderungen sind nur von Seiten dieser App erlaubt. Verglichen wird mit der Adresse,
 * über die die App gerade aufgerufen wird. SvelteKits eingebaute Prüfung (in vite.config.ts
 * abgeschaltet) verlangt stattdessen eine fest konfigurierte ORIGIN und lehnt sonst alles ab.
 */
function isSameOrigin(request: Request): boolean {
	const origin = request.headers.get('origin');
	if (!origin) return false;
	if (process.env.ORIGIN && origin === process.env.ORIGIN) return true;
	return URL.canParse(origin) && new URL(origin).host === request.headers.get('host');
}

export const handle: Handle = ({ event, resolve }) => {
	if (!SAFE_METHODS.has(event.request.method) && !isSameOrigin(event.request)) {
		return Response.json(
			{ message: 'Anfrage von einer fremden Seite abgelehnt.' },
			{ status: 403 }
		);
	}
	return resolve(event);
};

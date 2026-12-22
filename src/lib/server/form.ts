import { fail } from '@sveltejs/kit';

/** Liest einen FormData-Wert sicher als String aus (Datei-Uploads werden als leerer String behandelt). */
export function formString(value: FormDataEntryValue | null): string {
	return typeof value === 'string' ? value : '';
}

/** Führt eine Änderung aus und macht aus Fehlern eine Meldung für das Formular. */
export function attempt(change: () => void) {
	try {
		change();
	} catch (err) {
		return fail(400, { error: (err as Error).message });
	}
}

/** Cent-Betrag aus einem Textfeld: leer = null (ohne Geld), Komma und Punkt sind erlaubt. */
export function parseCents(value: FormDataEntryValue | null): number | null {
	const raw = formString(value).trim().replace(',', '.');
	if (raw === '') return null;
	const cents = Number(raw);
	if (!Number.isFinite(cents) || cents < 0) {
		throw new Error('Bitte einen gültigen, nicht-negativen Cent-Betrag eingeben.');
	}
	return cents === 0 ? null : cents;
}

/** Punkte je Teilnehmer aus Feldern `points_<id>`; leere Felder zählen als 0. */
export function parsePoints(
	data: FormData,
	participants: { id: string }[]
): Record<string, number> {
	const raw = participants.map(({ id }) => [id, formString(data.get(`points_${id}`)).trim()]);
	if (raw.every(([, value]) => value === '')) {
		throw new Error('Bitte mindestens eine Punktzahl eintragen.');
	}
	return Object.fromEntries(raw.map(([id, value]) => [id, Number(value)]));
}

// Feste Zeitzone, damit Server (Container läuft in UTC) und Browser dasselbe anzeigen.
const timeZone = 'Europe/Berlin';

const dateTime = new Intl.DateTimeFormat('de-DE', {
	timeZone,
	day: '2-digit',
	month: '2-digit',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit'
});
const date = new Intl.DateTimeFormat('de-DE', {
	timeZone,
	day: '2-digit',
	month: '2-digit',
	year: 'numeric'
});
const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const oneDecimal = new Intl.NumberFormat('de-DE', {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1
});

export const formatDateTime = (value: Date): string => dateTime.format(value);
export const formatDate = (value: Date): string => date.format(value);
export const formatCents = (cents: number): string => euro.format(cents / 100);
export const formatDecimal = (value: number): string => oneDecimal.format(value);

/** „Anna“, „Anna und Ben“, „Anna, Ben und Chris“ */
export function joinNames(names: string[]): string {
	if (names.length <= 1) return names[0] ?? '';
	return `${names.slice(0, -1).join(', ')} und ${names[names.length - 1]}`;
}

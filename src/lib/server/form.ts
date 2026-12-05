/** Liest einen FormData-Wert sicher als String aus (Datei-Uploads werden als leerer String behandelt). */
export function formString(value: FormDataEntryValue | null): string {
	return typeof value === 'string' ? value : '';
}

import Database from 'better-sqlite3';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { client } from './db';
import { importInto, type ImportResult } from './db/import';

async function withTempFile<T>(use: (path: string) => Promise<T>): Promise<T> {
	const dir = await mkdtemp(join(tmpdir(), 'romme-'));
	try {
		return await use(join(dir, 'romme.db'));
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}

/** Konsistente Kopie der kompletten Datenbank, auch während die App benutzt wird. */
export function createBackup(): Promise<Buffer> {
	return withTempFile(async (path) => {
		await client.backup(path);
		return readFile(path);
	});
}

export function importBackup(content: Uint8Array): Promise<ImportResult> {
	return withTempFile(async (path) => {
		await writeFile(path, content);
		const source = new Database(path);
		try {
			return importInto(client, source);
		} catch (err) {
			if ((err as { code?: string }).code === 'SQLITE_NOTADB') {
				throw new Error('Die Datei ist keine Romme-Rechner-Datenbank.', { cause: err });
			}
			throw err;
		} finally {
			source.close();
		}
	});
}

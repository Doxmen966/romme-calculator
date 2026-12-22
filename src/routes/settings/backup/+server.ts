import { createBackup } from '#lib/server/backup.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const day = new Date().toISOString().slice(0, 10);
	return new Response(new Uint8Array(await createBackup()), {
		headers: {
			'content-type': 'application/vnd.sqlite3',
			'content-disposition': `attachment; filename="romme-backup-${day}.db"`,
			'cache-control': 'no-store'
		}
	});
};

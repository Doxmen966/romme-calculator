import { db } from './db';
import { settings } from './db/schema';
import { eq } from 'drizzle-orm';

export function getDefaultCentsPerPoint(): number | null {
	const row = db.query.settings.findFirst({ where: eq(settings.id, 'app') }).sync();
	return row?.defaultCentsPerPoint ?? null;
}

export function setDefaultCentsPerPoint(value: number | null): void {
	db.insert(settings)
		.values({ id: 'app', defaultCentsPerPoint: value })
		.onConflictDoUpdate({ target: settings.id, set: { defaultCentsPerPoint: value } })
		.run();
}

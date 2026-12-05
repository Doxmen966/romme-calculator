import { db } from './db';
import { settings } from './db/schema';
import { eq } from 'drizzle-orm';

export async function getDefaultCentsPerPoint(): Promise<number | null> {
	const row = await db.query.settings.findFirst({ where: eq(settings.id, 'app') });
	return row?.defaultCentsPerPoint ?? null;
}

export async function setDefaultCentsPerPoint(value: number | null): Promise<void> {
	await db
		.insert(settings)
		.values({ id: 'app', defaultCentsPerPoint: value })
		.onConflictDoUpdate({ target: settings.id, set: { defaultCentsPerPoint: value } });
}

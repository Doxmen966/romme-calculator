import { json } from '@sveltejs/kit';
import { getRoundBucketsForPlayer } from '#lib/server/statistics.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const buckets = await getRoundBucketsForPlayer(params.playerId);
	return json(buckets);
};

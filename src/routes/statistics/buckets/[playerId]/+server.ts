import { json } from '@sveltejs/kit';
import { getRoundBucketsForPlayer } from '#lib/server/statistics.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params }) => {
	const buckets = getRoundBucketsForPlayer(params.playerId);
	return json(buckets);
};

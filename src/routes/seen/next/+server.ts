import { error, json } from '@sveltejs/kit';
import { nextTitles, parseChoice } from '#lib/server/seen/service.ts';
import type { RequestHandler } from './$types';

/** GET ?medium&genre&page → the following batch of titles to ask about. */
export const GET: RequestHandler = async ({ locals, url }) => {
	const choice = parseChoice(url.searchParams);
	const page = url.searchParams.get('page') ?? '';
	if (!choice?.genre || !/^[1-9]\d{0,2}$/.test(page)) error(400, 'invalid medium, genre or page');
	if (!locals.tmdb) error(503, locals.m.errors.tmdbNotConfigured);
	try {
		return json(
			await nextTitles(locals.db, locals.tmdb, {
				medium: choice.medium,
				genre: choice.genre,
				lang: locals.lang,
				fromPage: Number(page)
			})
		);
	} catch (e) {
		console.error('loading more titles failed', e);
		error(502, locals.m.errors.tmdbRequest(e instanceof Error ? e.message : String(e)));
	}
};

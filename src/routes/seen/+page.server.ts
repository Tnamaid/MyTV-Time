import { fail, redirect } from '@sveltejs/kit';
import { enumField, handleBadInput, intField } from '#lib/server/forms.ts';
import { answerNotSeen, answerSeen, nextTitles, parseChoice, undoAnswer } from '#lib/server/seen/service.ts';
import { addSeries } from '#lib/server/titles/service.ts';
import type { Actions, PageServerLoad } from './$types';

const KINDS = ['movie', 'series'] as const;
const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const load: PageServerLoad = async ({ locals, url }) => {
	const choice = parseChoice(url.searchParams);
	const base = {
		configured: locals.tmdb !== null,
		medium: choice?.medium ?? null,
		genre: choice?.genre ?? null,
		batch: null,
		error: null as string | null
	};
	if (!locals.tmdb || !choice?.genre) return base;
	try {
		const batch = await nextTitles(locals.db, locals.tmdb, {
			medium: choice.medium,
			genre: choice.genre,
			lang: locals.lang
		});
		return { ...base, batch };
	} catch (e) {
		console.error('loading titles to ask about failed', e);
		return { ...base, error: locals.m.errors.tmdbRequest(errText(e)) };
	}
};

export const actions: Actions = {
	/** seen: add + log as watched. partly (series): add, then open its page to tick episodes. */
	answer: async ({ request, locals }) => {
		let openTitle: number | null = null;
		const result = await handleBadInput(async () => {
			const form = await request.formData();
			const tmdbId = intField(form, 'tmdbId');
			const kind = enumField(form, 'kind', KINDS);
			const answer = enumField(form, 'answer', kind === 'series' ? ['seen', 'partly', 'not_seen'] : ['seen', 'not_seen']);
			if (answer === 'not_seen') {
				answerNotSeen(locals.db, kind, tmdbId);
				return { ok: true };
			}
			if (!locals.tmdb) return fail(503, { message: locals.m.errors.tmdbNotConfigured });
			try {
				if (answer === 'partly') openTitle = await addSeries(locals.db, locals.tmdb, tmdbId);
				else await answerSeen(locals.db, locals.tmdb, kind, tmdbId);
				return { ok: true };
			} catch (e) {
				console.error(`answer ${answer} on ${kind} ${tmdbId} failed`, e);
				return fail(502, { message: locals.m.errors.tmdbRequest(errText(e)) });
			}
		});
		// Outside the try/catch above: redirect() works by throwing.
		if (openTitle !== null) redirect(303, `/title/${openTitle}`);
		return result;
	},

	undo: ({ request, locals }) =>
		handleBadInput(async () => {
			const form = await request.formData();
			undoAnswer(locals.db, enumField(form, 'kind', KINDS), intField(form, 'tmdbId'));
			return { ok: true };
		})
};

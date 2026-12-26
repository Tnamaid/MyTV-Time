import { resolve } from 'node:path';
import { fail } from '@sveltejs/kit';
import { LANGS, LANG_COOKIE } from '#lib/i18n.ts';
import { enumField, handleBadInput } from '#lib/server/forms.ts';
import { currentImport, startImport } from '#lib/server/import/job.ts';
import { readUploads, UploadError } from '#lib/server/import/upload.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	// Same default as hooks.server.ts; resolved so it is clear which file to copy.
	dbPath: resolve(process.env.DB_PATH || './data/tracker.db'),
	tmdbConfigured: locals.tmdb !== null,
	importJob: currentImport()
});

export const actions: Actions = {
	language: ({ request, cookies, url }) =>
		handleBadInput(async () => {
			const lang = enumField(await request.formData(), 'lang', LANGS);
			// 400 days is the longest browsers keep a cookie. Plain http (localhost) needs secure: false.
			cookies.set(LANG_COOKIE, lang, { path: '/', maxAge: 400 * 86_400, secure: url.protocol === 'https:' });
		}),

	import: async ({ request, locals }) => {
		const { m } = locals;
		if (!locals.tmdb) return fail(503, { message: m.errors.tmdbNotConfigured });
		if (currentImport()?.status === 'running') return fail(409, { message: m.importErrors.running });
		let form: FormData;
		try {
			form = await request.formData();
		} catch (e) {
			// adapter-node refuses bodies over BODY_SIZE_LIMIT (set in the Dockerfile).
			if ((e as { status?: number }).status === 413) return fail(413, { message: m.importErrors.tooBig });
			throw e;
		}
		try {
			const bundle = await readUploads(form.getAll('files').filter((f) => f instanceof File));
			if (!startImport(locals.db, locals.tmdb, bundle)) return fail(409, { message: m.importErrors.running });
		} catch (e) {
			if (!(e instanceof UploadError)) throw e;
			const text = m.importErrors[e.problem];
			return fail(400, { message: typeof text === 'function' ? text(e.detail) : text });
		}
	}
};

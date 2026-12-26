// See https://svelte.dev/docs/kit/types#app.d.ts
import type { Db } from '#lib/server/db/client.ts';
import type { Lang, Messages } from '#lib/i18n.ts';
import type { TmdbApi } from '#lib/server/tmdb/client.ts';

declare global {
	namespace App {
		interface Error {
			message: string;
		}
		interface Locals {
			db: Db;
			/** null when neither TMDB_API_KEY nor TMDB_FAKE=1 is set. */
			tmdb: TmdbApi | null;
			lang: Lang;
			/** Interface texts in `lang`. */
			m: Messages;
		}
		interface PageData {
			lang: Lang;
		}
	}
}

export {};

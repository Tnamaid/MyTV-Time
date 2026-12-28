import { and, eq, inArray, sql } from 'drizzle-orm';
import type { Lang } from '#lib/i18n.ts';
import { GENRES, isMedium, type Medium } from '#lib/genres.ts';
import type { Db } from '../db/client';
import { episode, season, seenAnswer, title, watch } from '../db/schema';
import { today } from '../time';
import { addMovie, addSeries } from '../titles/service';
import { yearOf, type TmdbLike } from '../titles/sync';
import { isAnime } from '../tmdb/anime';
import { TMDB_IMAGE_BASE, type DiscoverPage, type TmdbApi } from '../tmdb/client';
import { markAllAired, markMovie } from '../watches/service';

export type Kind = 'movie' | 'series';

export type SeenTitle = {
	kind: Kind;
	tmdbId: number;
	name: string;
	originalName: string;
	year: number | null;
	posterUrl: string | null;
	overview: string;
};

/** `nextPage`: where to go on from, null once every title has been listed. */
export type SeenBatch = { titles: SeenTitle[]; nextPage: number | null };

const ANIMATION = 16;
const TMDB_LANGUAGE: Record<Lang, string> = { en: 'en-US', fr: 'fr-FR' };
/** Keep reading pages until a batch has this many titles left to ask about. */
const MIN_TITLES = 10;
/** Pages read at once after the first one, to get quickly past those already answered. */
const PARALLEL_PAGES = 5;

/** The medium and genre of a URL, or null when they are missing or unknown. */
export function parseChoice(params: URLSearchParams): { medium: Medium; genre: number | null } | null {
	const medium = params.get('medium');
	if (!isMedium(medium)) return null;
	const genre = Number(params.get('genre'));
	return { medium, genre: GENRES[medium].includes(genre) ? genre : null };
}

/** Those of `ids` not to ask about: already answered, watched (even partly), or kept for later. */
function settled(db: Db, kind: Kind, ids: number[]): Set<number> {
	if (!ids.length) return new Set();
	const answered = db
		.select({ id: seenAnswer.tmdbId })
		.from(seenAnswer)
		.where(and(eq(seenAnswer.kind, kind), inArray(seenAnswer.tmdbId, ids)))
		.all();
	const known = db
		.select({ id: title.tmdbId })
		.from(title)
		.where(
			and(
				eq(title.kind, kind),
				inArray(title.tmdbId, ids),
				// Literal "title"."id": see libraryState in routes/search/+page.server.ts.
				sql`(EXISTS (SELECT 1 FROM watch w WHERE w.title_id = "title"."id")
					OR EXISTS (SELECT 1 FROM watchlist wl WHERE wl.title_id = "title"."id"))`
			)
		)
		.all();
	return new Set([...answered, ...known].map((r) => r.id));
}

/** The next titles of a genre to ask about, best known first, reading TMDB from `fromPage` on. */
export async function nextTitles(
	db: Db,
	tmdb: Pick<TmdbApi, 'discover'>,
	opts: { medium: Medium; genre: number; lang: Lang; fromPage?: number },
	todayStr: string = today()
): Promise<SeenBatch> {
	const { medium, genre } = opts;
	const kind: Kind = medium === 'movie' ? 'movie' : 'series';
	const read = (page: number) =>
		tmdb.discover(kind, {
			genres: medium === 'anime' ? [ANIMATION, genre] : [genre],
			originCountry: medium === 'anime' ? 'JP' : undefined,
			releasedBy: todayStr,
			language: TMDB_LANGUAGE[opts.lang],
			page
		});

	const found = new Map<number, SeenTitle>();
	const collect = ({ results }: DiscoverPage) => {
		// Anime have their own entry, so they are not offered among the series.
		const wanted = results.filter(
			(r) =>
				medium !== 'series' || !isAnime({ genres: r.genreIds.map((id) => ({ id })), origin_country: r.originCountry })
		);
		const skip = settled(db, kind, wanted.map((r) => r.id));
		for (const r of wanted) {
			if (skip.has(r.id)) continue;
			found.set(r.id, {
				kind,
				tmdbId: r.id,
				name: r.name,
				originalName: r.originalName,
				year: yearOf(r.date),
				posterUrl: r.posterPath ? TMDB_IMAGE_BASE + r.posterPath : null,
				overview: r.overview
			});
		}
	};

	let page = opts.fromPage ?? 1;
	const first = await read(page++);
	collect(first);
	while (found.size < MIN_TITLES && page <= first.totalPages) {
		const count = Math.min(PARALLEL_PAGES, first.totalPages - page + 1);
		const pages = await Promise.all(Array.from({ length: count }, (_, i) => read(page + i)));
		pages.forEach(collect);
		page += count;
	}
	return { titles: [...found.values()], nextPage: page <= first.totalPages ? page : null };
}

function saveAnswer(db: Db, a: typeof seenAnswer.$inferInsert) {
	db.insert(seenAnswer)
		.values(a)
		.onConflictDoUpdate({
			target: [seenAnswer.kind, seenAnswer.tmdbId],
			set: { answer: a.answer, addedTitle: a.addedTitle ?? false, answeredAt: a.answeredAt }
		})
		.run();
}

const findTitle = (db: Db, kind: Kind, tmdbId: number) =>
	db.select().from(title).where(and(eq(title.kind, kind), eq(title.tmdbId, tmdbId))).get();

const isTitleWatched = (db: Db, titleId: number) =>
	!!db.select({ id: watch.id }).from(watch).where(eq(watch.titleId, titleId)).limit(1).get();

/** Adds the title and logs it as watched: the movie, or every aired episode of the series. */
export async function answerSeen(
	db: Db, tmdb: TmdbLike, kind: Kind, tmdbId: number, at: Date = new Date(), todayStr: string = today()
): Promise<void> {
	const addedTitle = !findTitle(db, kind, tmdbId);
	const titleId = kind === 'movie' ? await addMovie(db, tmdb, tmdbId) : await addSeries(db, tmdb, tmdbId);
	db.transaction((t) => {
		const tx = t as unknown as Db;
		// Sent twice (or watched meanwhile): one watch is enough, and the first answer stands.
		if (isTitleWatched(tx, titleId)) return;
		if (kind === 'movie') markMovie(tx, titleId, at);
		else markAllAired(tx, titleId, at, todayStr);
		saveAnswer(tx, { kind, tmdbId, answer: 'seen', addedTitle, answeredAt: at.toISOString() });
	});
}

export function answerNotSeen(db: Db, kind: Kind, tmdbId: number, at: Date = new Date()): void {
	saveAnswer(db, { kind, tmdbId, answer: 'not_seen', answeredAt: at.toISOString() });
}

/**
 * Takes an answer back, so the title can be asked about again. For "seen", removes the watches that
 * answer logged, then the title too if the answer added it and nothing else was done with it since.
 */
export function undoAnswer(db: Db, kind: Kind, tmdbId: number): void {
	db.transaction((t) => {
		const tx = t as unknown as Db;
		const which = and(eq(seenAnswer.kind, kind), eq(seenAnswer.tmdbId, tmdbId));
		const given = tx.select().from(seenAnswer).where(which).get();
		if (!given) return;
		tx.delete(seenAnswer).where(which).run();
		const row = findTitle(tx, kind, tmdbId);
		if (given.answer !== 'seen' || !row) return;
		tx.delete(watch)
			.where(and(eq(watch.titleId, row.id), eq(watch.source, 'app'), eq(watch.watchedAt, given.answeredAt)))
			.run();
		const used = row.followed || row.archived || row.stars !== null || isTitleWatched(tx, row.id);
		const listed = settled(tx, kind, [tmdbId]).size > 0;
		if (!given.addedTitle || used || listed) return;
		tx.delete(episode).where(eq(episode.titleId, row.id)).run();
		tx.delete(season).where(eq(season.titleId, row.id)).run();
		tx.delete(title).where(eq(title.id, row.id)).run();
	});
}

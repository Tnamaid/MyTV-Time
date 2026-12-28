import { expect, test, vi } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { GENRES } from '../../src/lib/genres';
import { messages } from '../../src/lib/i18n';
import { openDb } from '../../src/lib/server/db/client';
import { episode, season, seenAnswer, title, watch } from '../../src/lib/server/db/schema';
import {
	answerNotSeen, answerSeen, nextTitles, parseChoice, undoAnswer
} from '../../src/lib/server/seen/service';
import { addMovie, addToWatchlist, setStars } from '../../src/lib/server/titles/service';
import type { DiscoverQuery, DiscoverResult } from '../../src/lib/server/tmdb/client';
import { markMovie } from '../../src/lib/server/watches/service';
import { ep, fakeTmdb, show } from './fakeTmdb';

const TODAY = '2026-06-01';
const AT = new Date('2026-06-01T10:00:00.000Z');

const hit = (id: number, over: Partial<DiscoverResult> = {}): DiscoverResult => ({
	id, name: `T${id}`, originalName: `O${id}`, date: '2001-01-01', posterPath: '/p.jpg', overview: '', genreIds: [28], originCountry: [], ...over
});
/** Discover answering from fixed pages. */
const discover = (...pages: DiscoverResult[][]) => ({
	discover: vi.fn(async (_kind: 'movie' | 'series', q: DiscoverQuery) => ({ results: pages[q.page - 1] ?? [], totalPages: pages.length }))
});
const movie = (id: number) => ({
	id, title: `M${id}`, original_title: `M${id}`, release_date: '2001-01-01', poster_path: null, overview: '', genres: []
});
const tmdb = fakeTmdb({
	movies: { 1: movie(1), 2: movie(2), 3: movie(3) },
	shows: { 1: show({ seasons: [0, 1, 2].map((n) => ({ season_number: n, name: `S${n}`, air_date: null })) }) },
	seasons: {
		'1:0': { episodes: [ep(0, 1)] },
		'1:1': { episodes: [ep(1, 1), ep(1, 2)] },
		'1:2': { episodes: [ep(2, 1), ep(2, 2, { air_date: '2099-01-01' })] }
	}
});
const ids = (b: { titles: { tmdbId: number }[] }) => b.titles.map((t) => t.tmdbId);

test('skips titles answered, watched or on the watchlist; the other kind with the same id does not count', async () => {
	const db = openDb(':memory:');
	answerNotSeen(db, 'movie', 1);
	answerNotSeen(db, 'series', 4);
	markMovie(db, await addMovie(db, tmdb, 2));
	addToWatchlist(db, await addMovie(db, tmdb, 3));
	const api = discover([1, 2, 3, 4, 5].map((n) => hit(n)));
	const batch = await nextTitles(db, api, { medium: 'movie', genre: 28, lang: 'fr' }, TODAY);
	expect(ids(batch)).toEqual([4, 5]);
	expect(batch.nextPage).toBeNull();
	expect(batch.titles[0]).toMatchObject({ kind: 'movie', name: 'T4', year: 2001, posterUrl: 'https://image.tmdb.org/t/p/w342/p.jpg' });
	expect(api.discover).toHaveBeenCalledWith('movie', { genres: [28], originCountry: undefined, releasedBy: TODAY, language: 'fr-FR', page: 1 });
});

test('goes through every page exactly once, past the ones already answered', async () => {
	const db = openDb(':memory:');
	const all = Array.from({ length: 240 }, (_, i) => i + 1);
	const api = discover(...Array.from({ length: 12 }, (_, p) => all.slice(p * 20, p * 20 + 20).map((n) => hit(n))));
	for (const n of all.slice(0, 70)) answerNotSeen(db, 'movie', n);
	const seen: number[] = [];
	let fromPage: number | null = 1;
	while (fromPage !== null) {
		const b = await nextTitles(db, api, { medium: 'movie', genre: 28, lang: 'en', fromPage }, TODAY);
		seen.push(...ids(b));
		fromPage = b.nextPage;
	}
	expect(seen).toEqual(all.slice(70));
	expect(api.discover).toHaveBeenCalledTimes(12);
});

test('anime are Japanese animation only, and are left out of series', async () => {
	const db = openDb(':memory:');
	const api = discover([hit(1, { genreIds: [16, 35], originCountry: ['JP'] }), hit(2, { genreIds: [16, 35], originCountry: ['US'] })]);
	expect(ids(await nextTitles(db, api, { medium: 'series', genre: 35, lang: 'en' }, TODAY))).toEqual([2]);
	await nextTitles(db, api, { medium: 'anime', genre: 35, lang: 'en' }, TODAY);
	expect(api.discover).toHaveBeenLastCalledWith('series', expect.objectContaining({ genres: [16, 35], originCountry: 'JP' }));
});

test('seen series: every aired episode but the specials; undo removes all traces', async () => {
	const db = openDb(':memory:');
	await answerSeen(db, tmdb, 'series', 1, AT, TODAY);
	const watched = db
		.select({ s: episode.seasonNumber, e: episode.episodeNumber })
		.from(watch)
		.innerJoin(episode, eq(watch.episodeId, episode.id))
		.all();
	expect(watched).toEqual([{ s: 1, e: 1 }, { s: 1, e: 2 }, { s: 2, e: 1 }]);
	await answerSeen(db, tmdb, 'series', 1, new Date(), TODAY); // sent twice
	expect(db.select().from(watch).all()).toHaveLength(3);

	undoAnswer(db, 'series', 1);
	for (const t of [watch, episode, season, title, seenAnswer]) expect(db.select().from(t).all()).toEqual([]);
});

test('undo keeps a title that was there before, or that was rated or watched again since', async () => {
	const db = openDb(':memory:');
	await addMovie(db, tmdb, 1);
	for (const id of [1, 2, 3]) await answerSeen(db, tmdb, 'movie', id, AT, TODAY);
	const idOf = (tmdbId: number) =>
		db.select().from(title).where(and(eq(title.kind, 'movie'), eq(title.tmdbId, tmdbId))).get()!.id;
	setStars(db, idOf(2), 5);
	markMovie(db, idOf(3), new Date('2026-06-02T10:00:00.000Z'));
	for (const id of [1, 2, 3]) undoAnswer(db, 'movie', id);
	expect(db.select().from(title).all().map((t) => t.tmdbId)).toEqual([1, 2, 3]);
	expect(db.select().from(watch).all().map((w) => w.titleId)).toEqual([idOf(3)]);
	undoAnswer(db, 'movie', 99); // nothing to undo
});

test('parseChoice ignores unknown values', () => {
	const parse = (q: string) => parseChoice(new URLSearchParams(q));
	expect(parse('')).toBeNull();
	expect(parse('medium=book&genre=28')).toBeNull();
	expect(parse('medium=movie')).toEqual({ medium: 'movie', genre: null });
	expect(parse('medium=series&genre=28')).toEqual({ medium: 'series', genre: null }); // a movie-only genre
	expect(parse('medium=movie&genre=28')).toEqual({ medium: 'movie', genre: 28 });
});

test('every offered genre has a name in both languages', () => {
	for (const id of Object.values(GENRES).flat()) {
		expect(messages.en.seen.genres[id]).toBeTruthy();
		expect(messages.fr.seen.genres[id]).toBeTruthy();
	}
});

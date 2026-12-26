import { describe, expect, it } from 'vitest';
import { openDb } from '../../src/lib/server/db/client';
import { title, watch } from '../../src/lib/server/db/schema';
import { importWhileServing } from '../../src/lib/server/import/job';
import { mergeExports } from '../../src/lib/server/import/merge';
import type { EpisodeWatchRow, ParsedExport } from '../../src/lib/server/import/parse';
import { addSeries } from '../../src/lib/server/titles/service';
import { TmdbError } from '../../src/lib/server/tmdb/client';
import { ep, fakeTmdb, show } from './fakeTmdb';

const row = (series: number, n: number): EpisodeWatchRow => ({
	tvdbSeriesId: series, tvdbEpisodeId: series * 10 + n, season: 1, episode: n, seriesName: `S${series}`,
	watchedAt: `2020-01-0${n}T10:00:00Z`, isRewatch: false
});
const parsed: ParsedExport = {
	source: 'tvtime1', episodes: [row(501, 1), row(501, 2), row(502, 1)], movies: [], shows: [],
	rowStats: { noShowId: 0, noEpisodeId: 0, noNumbers: 0 }
};
const bundle = mergeExports(parsed);
const seasons = { episodes: [ep(1, 1), ep(1, 2)] };
const tmdb = () =>
	fakeTmdb({
		tvdb: { 501: 1, 502: 2 },
		shows: { 1: show({ id: 1, external_ids: { tvdb_id: 501 } }), 2: show({ id: 2, external_ids: { tvdb_id: 502 } }) },
		seasons: { '1:1': seasons, '2:1': seasons }
	});

describe('importWhileServing', () => {
	it('imports, reports progress, and can be run again without duplicates', async () => {
		const db = openDb(':memory:');
		const steps: string[] = [];
		const report = await importWhileServing(db, tmdb(), bundle, (d, t) => steps.push(`${d}/${t}`));
		expect(report).toMatchObject({ shows: 2, episodeWatches: 3, episodeWatchesUnmatched: 0, skippedExisting: 0 });
		expect(steps).toEqual(['0/2', '1/2', '2/2']);
		expect(db.select().from(watch).all()).toHaveLength(3);
		expect((await importWhileServing(db, tmdb(), bundle)).skippedExisting).toBe(3);
		expect(db.select().from(watch).all()).toHaveLength(3);
	});

	it('the app can write while titles are looked up, even a title of the import', async () => {
		const db = openDb(':memory:');
		const fake = tmdb();
		let used = false;
		const slow = {
			...fake,
			findByTvdb: async (id: number) => {
				if (!used) {
					used = true;
					expect(db.$client.inTransaction).toBe(false);
					await addSeries(db, fake, 2, { follow: true });
				}
				return fake.findByTvdb(id);
			}
		};
		await importWhileServing(db, slow, bundle);
		const titles = db.select().from(title).all();
		expect(titles.map((t) => [t.tmdbId, t.followed]).sort()).toEqual([[1, false], [2, true]]);
		expect(db.select().from(watch).all().every((w) => w.episodeId !== null)).toBe(true);
	});

	it('looks up what the library lost meanwhile, then finishes', async () => {
		const db = openDb(':memory:');
		const fake = tmdb();
		await addSeries(db, fake, 1);
		let calls = 0;
		const changing = {
			...fake,
			findByTvdb: async (id: number) => {
				// The rehearsal found title 1 in its copy, so it never fetched it; remove it from the real library.
				if (calls++ === 0) db.$client.exec('DELETE FROM episode; DELETE FROM season; DELETE FROM title;');
				return fake.findByTvdb(id);
			}
		};
		expect(await importWhileServing(db, changing, bundle)).toMatchObject({ shows: 2, episodeWatchesUnmatched: 0 });
		expect(calls).toBe(2); // one per show: nothing is asked twice
	});

	it('writes nothing when TMDB cannot be used', async () => {
		const db = openDb(':memory:');
		const down = { ...tmdb(), getShow: async () => Promise.reject(new TmdbError(401)) };
		await expect(importWhileServing(db, down, bundle)).rejects.toMatchObject({ status: 401 });
		expect(db.select().from(watch).all()).toHaveLength(0);
		expect(db.$client.inTransaction).toBe(false);
	});
});

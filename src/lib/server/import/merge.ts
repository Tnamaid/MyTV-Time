import type { EpisodeRowStats, EpisodeWatchRow, ParsedExport } from './parse';

type Source = 'tvtime1' | 'tvtime2';
export type ImportShow = {
	tvdbId: number;
	name: string;
	followed: boolean;
	archived: boolean;
	forLater: boolean;
	/** TV Time's nb_episodes_seen (max across both exports), null/absent when unknown. Sanity check only. */
	nbEpisodesSeen?: number | null;
};
export type ImportEpisodeWatch = EpisodeWatchRow & { source: Source; importKey: string };
export type ImportMovieWatch = { at: string; source: Source; importKey: string };
export type ImportMovie = {
	uuid: string;
	name: string;
	releaseYear: number | null;
	watches: ImportMovieWatch[];
	forLater: boolean;
};
export type ImportBundle = {
	shows: Map<number, ImportShow>;
	episodeWatches: ImportEpisodeWatch[];
	movies: Map<string, ImportMovie>;
	/** Per export: incomplete watch rows (see EpisodeRowStats), for the import report. */
	rowStats?: Record<Source, EpisodeRowStats>;
};

const minute = (iso: string) => iso.slice(0, 16);

/**
 * Dedupe key of an episode watch. Rows with an ep_id keep the historic `ep:<ep_id>:<minute>`
 * form (so re-runs over an earlier import still dedupe); rows without one fall back to the
 * show and whatever numbers they have.
 */
export function episodeImportKey(e: EpisodeWatchRow): string {
	if (e.tvdbEpisodeId !== null) return `ep:${e.tvdbEpisodeId}:${minute(e.watchedAt)}`;
	return `ep:s${e.tvdbSeriesId}:${e.season ?? '-'}x${e.episode ?? '-'}:${minute(e.watchedAt)}`;
}
const byTimeThenKey = (a: { at: string; importKey: string }, b: { at: string; importKey: string }) =>
	a.at < b.at ? -1 : a.at > b.at ? 1 : a.importKey < b.importKey ? -1 : a.importKey > b.importKey ? 1 : 0;

/**
 * Union of one or two TV Time exports. Pure and deterministic: precedence and
 * first-seen order depend on each export's `source`, not argument position
 * (tvtime1 is processed first, tvtime2 values win).
 */
export function mergeExports(...exports: ParsedExport[]): ImportBundle {
	const ordered = [...exports].sort((x, y) => (x.source < y.source ? -1 : x.source > y.source ? 1 : 0));

	const shows = new Map<number, ImportShow>();
	for (const exp of ordered) {
		for (const s of exp.shows) {
			// tvtime2 flags win; but keep a known name and the larger nb_episodes_seen.
			const prev = shows.get(s.tvdbId);
			const seen = [prev?.nbEpisodesSeen, s.nbEpisodesSeen].filter((n): n is number => typeof n === 'number');
			shows.set(s.tvdbId, {
				tvdbId: s.tvdbId,
				name: s.name || prev?.name || '',
				followed: s.followed,
				archived: s.archived,
				forLater: s.forLater,
				nbEpisodesSeen: seen.length ? Math.max(...seen) : null
			});
		}
	}

	const seen = new Set<string>();
	const tagged: (ImportEpisodeWatch & { at: string })[] = [];
	for (const exp of ordered) {
		for (const e of exp.episodes) {
			const importKey = episodeImportKey(e);
			if (seen.has(importKey)) continue;
			seen.add(importKey);
			tagged.push({ ...e, source: exp.source, importKey, at: e.watchedAt });
			const known = shows.get(e.tvdbSeriesId);
			if (!known) {
				shows.set(e.tvdbSeriesId, {
					tvdbId: e.tvdbSeriesId, name: e.seriesName, followed: false, archived: false, forLater: false, nbEpisodesSeen: null
				});
			} else if (!known.name && e.seriesName) {
				known.name = e.seriesName; // show files had no tv_show_name
			}
		}
	}
	tagged.sort(byTimeThenKey);
	const episodeWatches: ImportEpisodeWatch[] = tagged.map(({ at: _at, ...rest }) => rest);

	const movies = new Map<string, ImportMovie>();
	const toWatch = new Set<string>();
	const movieKeys = new Set<string>();
	for (const exp of ordered) {
		for (const m of exp.movies) {
			let cur = movies.get(m.uuid);
			if (!cur) {
				cur = { uuid: m.uuid, name: m.name, releaseYear: m.releaseYear, watches: [], forLater: false };
				movies.set(m.uuid, cur);
			} else {
				if (m.name) cur.name = m.name;
				if (m.releaseYear !== null) cur.releaseYear = m.releaseYear;
			}
			if (m.type === 'towatch') {
				toWatch.add(m.uuid);
				continue;
			}
			const importKey = `mv:${m.uuid}:${minute(m.createdAt)}`;
			if (movieKeys.has(importKey)) continue;
			movieKeys.add(importKey);
			cur.watches.push({ at: m.createdAt, source: exp.source, importKey });
		}
	}
	for (const m of movies.values()) {
		m.watches.sort(byTimeThenKey);
		m.forLater = toWatch.has(m.uuid) && m.watches.length === 0;
	}

	const zero = (): EpisodeRowStats => ({ noShowId: 0, noEpisodeId: 0, noNumbers: 0 });
	const rowStats: Record<Source, EpisodeRowStats> = { tvtime1: zero(), tvtime2: zero() };
	for (const exp of ordered) {
		const t = rowStats[exp.source];
		t.noShowId += exp.rowStats.noShowId;
		t.noEpisodeId += exp.rowStats.noEpisodeId;
		t.noNumbers += exp.rowStats.noNumbers;
	}

	return { shows, episodeWatches, movies, rowStats };
}

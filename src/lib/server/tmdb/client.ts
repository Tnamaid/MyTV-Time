export const TMDB_API_BASE = 'https://api.themoviedb.org';
export const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';

const MAX_RETRIES = 3;
const DEFAULT_RETRY_AFTER_S = 2;
const TIMEOUT_MS = 30_000;
/** Backoff before retry n (0-based) after a network error or 5xx: 1s, 2s, 4s. */
const backoffMs = (attempt: number) => 1000 * 2 ** attempt;

export interface Genre {
	id: number;
	name: string;
}

export interface ShowDetails {
	id: number;
	name: string;
	original_name: string;
	first_air_date: string | null;
	poster_path: string | null;
	overview: string;
	status: string;
	genres: Genre[];
	origin_country: string[];
	seasons: { season_number: number; name: string; air_date: string | null }[];
	external_ids: { tvdb_id: number | null; imdb_id?: string | null };
}

export interface SeasonDetails {
	episodes: {
		episode_number: number;
		season_number: number;
		id: number;
		name: string;
		air_date: string | null;
		runtime: number | null;
	}[];
}

export interface MovieDetails {
	id: number;
	title: string;
	original_title: string;
	release_date: string | null;
	poster_path: string | null;
	overview: string;
	genres: Genre[];
}

export interface MovieSearchResult {
	id: number;
	title: string;
	original_title: string;
	release_date: string;
	poster_path: string | null;
}

export interface TvSearchResult {
	id: number;
	name: string;
	original_name: string;
	first_air_date: string;
	poster_path: string | null;
}

/** One /discover result, movies and series brought to the same shape. */
export interface DiscoverResult {
	id: number;
	name: string;
	originalName: string;
	date: string | null;
	posterPath: string | null;
	overview: string;
	genreIds: number[];
	/** Series only; TMDB does not give it for movies. */
	originCountry: string[];
}

export interface DiscoverQuery {
	/** A title must have all of them. */
	genres: number[];
	originCountry?: string;
	/** Only titles released up to this date (YYYY-MM-DD). */
	releasedBy: string;
	/** TMDB language tag for names and summaries, e.g. fr-FR. */
	language: string;
	page: number;
}

export interface DiscoverPage {
	results: DiscoverResult[];
	totalPages: number;
}

/** TMDB refuses /discover pages past this one, whatever total_pages says. */
const MAX_DISCOVER_PAGE = 500;

export class TmdbError extends Error {
	constructor(
		public status: number,
		message?: string
	) {
		super(message ?? `TMDB request failed with status ${status}`);
		this.name = 'TmdbError';
	}
}

const defaultSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class TmdbClient {
	constructor(
		private apiKey: string,
		private fetchFn: typeof fetch = fetch,
		private sleep: (ms: number) => Promise<void> = defaultSleep
	) {}

	private async get<T>(path: string, params: Record<string, string | number | undefined> = {}): Promise<T> {
		const url = new URL(path, TMDB_API_BASE);
		url.searchParams.set('api_key', this.apiKey);
		for (const [k, v] of Object.entries(params)) {
			if (v !== undefined) url.searchParams.set(k, String(v));
		}
		// One attempt counter for every retryable failure: at most MAX_RETRIES + 1 requests.
		// 429 -> wait Retry-After (default 2s). Network error / timeout / 5xx -> back off 1s, 2s, 4s.
		// Exhausted: 429 -> TmdbError(429), 5xx -> TmdbError(status), network -> TmdbError(0).
		// Other non-2xx -> TmdbError(status) at once.
		for (let attempt = 0; ; attempt++) {
			let res: Response;
			let body: T;
			try {
				res = await this.fetchFn(url.toString(), { signal: AbortSignal.timeout(TIMEOUT_MS) });
				if (res.ok) body = (await res.json()) as T;
			} catch (e) {
				if (attempt >= MAX_RETRIES) {
					const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
					throw new TmdbError(0, `network error: ${msg}`);
				}
				await this.sleep(backoffMs(attempt));
				continue;
			}
			if (res.status === 429) {
				if (attempt >= MAX_RETRIES) throw new TmdbError(429, 'TMDB rate limit exceeded');
				const header = Number(res.headers.get('Retry-After'));
				const seconds = Number.isFinite(header) && header > 0 ? header : DEFAULT_RETRY_AFTER_S;
				await this.sleep(seconds * 1000);
				continue;
			}
			if (res.status >= 500) {
				if (attempt >= MAX_RETRIES) throw new TmdbError(res.status);
				await this.sleep(backoffMs(attempt));
				continue;
			}
			if (!res.ok) throw new TmdbError(res.status);
			return body!;
		}
	}

	async findByTvdb(tvdbId: number): Promise<number | null> {
		const r = await this.get<{ tv_results: { id: number }[] }>(`/3/find/${tvdbId}`, {
			external_source: 'tvdb_id'
		});
		return r.tv_results[0]?.id ?? null;
	}

	getShow(id: number): Promise<ShowDetails> {
		return this.get(`/3/tv/${id}`, { append_to_response: 'external_ids' });
	}

	getSeason(showId: number, n: number): Promise<SeasonDetails> {
		return this.get(`/3/tv/${showId}/season/${n}`);
	}

	async getEpisodeExternalIds(showId: number, s: number, e: number): Promise<{ tvdb_id: number | null }> {
		const r = await this.get<{ tvdb_id?: number | null }>(
			`/3/tv/${showId}/season/${s}/episode/${e}/external_ids`
		);
		return { tvdb_id: r.tvdb_id ?? null };
	}

	async searchMovie(query: string, year?: number): Promise<MovieSearchResult[]> {
		const r = await this.get<{ results: MovieSearchResult[] }>('/3/search/movie', { query, year });
		return r.results;
	}

	async searchTv(query: string): Promise<TvSearchResult[]> {
		const r = await this.get<{ results: TvSearchResult[] }>('/3/search/tv', { query });
		return r.results;
	}

	getMovie(id: number): Promise<MovieDetails> {
		return this.get(`/3/movie/${id}`);
	}

	/** Titles of the given genres, best known (most votes) first. */
	async discover(kind: 'movie' | 'series', q: DiscoverQuery): Promise<DiscoverPage> {
		type Raw = {
			id: number;
			title?: string;
			name?: string;
			original_title?: string;
			original_name?: string;
			release_date?: string;
			first_air_date?: string;
			poster_path: string | null;
			overview?: string;
			genre_ids?: number[];
			origin_country?: string[];
		};
		const r = await this.get<{ results: Raw[]; total_pages: number }>(
			kind === 'movie' ? '/3/discover/movie' : '/3/discover/tv',
			{
				with_genres: q.genres.join(','),
				with_origin_country: q.originCountry,
				[kind === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte']: q.releasedBy,
				sort_by: 'vote_count.desc',
				include_adult: 'false',
				language: q.language,
				page: q.page
			}
		);
		return {
			results: r.results.map((t) => ({
				id: t.id,
				name: t.title ?? t.name ?? '',
				originalName: t.original_title ?? t.original_name ?? '',
				date: t.release_date || t.first_air_date || null,
				posterPath: t.poster_path,
				overview: t.overview ?? '',
				genreIds: t.genre_ids ?? [],
				originCountry: t.origin_country ?? []
			})),
			totalPages: Math.min(r.total_pages, MAX_DISCOVER_PAGE)
		};
	}
}

/** Every TMDB call the app makes; implemented by TmdbClient and the e2e fake. */
export type TmdbApi = Pick<
	TmdbClient,
	'getShow' | 'getSeason' | 'getMovie' | 'searchMovie' | 'searchTv' | 'findByTvdb' | 'getEpisodeExternalIds' | 'discover'
>;

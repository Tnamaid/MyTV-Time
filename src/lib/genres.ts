/** What the "Seen it?" tab can ask about. Anime are Japanese animated series, as everywhere in the app. */
export const MEDIA = ['movie', 'series', 'anime'] as const;
export type Medium = (typeof MEDIA)[number];

/**
 * TMDB genre ids offered for each medium (names are in i18n.ts). TMDB has different genres for
 * movies and for series: "Fantasy" exists for movies, "Sci-fi & fantasy" for series.
 */
export const GENRES: Record<Medium, readonly number[]> = {
	movie: [28, 12, 16, 35, 80, 99, 18, 10751, 14, 36, 27, 10402, 9648, 10749, 878, 53, 10752, 37],
	series: [10759, 16, 35, 80, 99, 18, 10751, 10762, 9648, 10764, 10765, 10766, 10768, 37],
	anime: [10759, 35, 80, 18, 10751, 10762, 9648, 10765, 10768]
};

export const isMedium = (v: unknown): v is Medium => (MEDIA as readonly unknown[]).includes(v);

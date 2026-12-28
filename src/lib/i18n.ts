/**
 * Interface texts, English and French. `en` defines the shape; `fr` must have every key
 * (the type checker enforces it). Titles, summaries and episode names come from TMDB and
 * are not translated here.
 */
export const LANGS = ['en', 'fr'] as const;
export type Lang = (typeof LANGS)[number];

/** Cookie holding the language picked in Settings. Without it, the browser's language decides. */
export const LANG_COOKIE = 'lang';

export const isLang = (v: unknown): v is Lang => (LANGS as readonly unknown[]).includes(v);

/** The saved choice, else the first supported language of an Accept-Language header, else English. */
export function pickLang(saved: string | undefined, acceptLanguage: string | null): Lang {
	if (isLang(saved)) return saved;
	const wanted = (acceptLanguage ?? '')
		.split(',')
		.map((part) => {
			const [tag, ...params] = part.trim().toLowerCase().split(';');
			const q = params.map((p) => /^\s*q=([\d.]+)\s*$/.exec(p)?.[1]).find((v) => v !== undefined);
			return { lang: tag.split('-')[0], q: q === undefined ? 1 : Number(q) };
		})
		.filter((w) => w.q > 0)
		.sort((a, b) => b.q - a.q);
	return wanted.map((w) => w.lang).find(isLang) ?? 'en';
}

const s = (n: number) => (n === 1 ? '' : 's');
const es = (n: number) => (n === 1 ? '' : 'es');
/** French plural: 0 and 1 are singular. */
const p = (n: number) => (n < 2 ? '' : 's');

const en = {
	nav: {
		main: 'Main', upNext: 'Up next', upcoming: 'Upcoming', library: 'Library', watchlist: 'Watchlist',
		seen: 'Seen it?', search: 'Search', settings: 'Settings',
		openIssues: (n: number) => `(${n} open import issue${s(n)})`
	},
	kind: { movie: 'Movie', series: 'Series', anime: 'Anime' },
	kinds: { movies: 'Movies', series: 'Series', anime: 'Anime' },
	yes: 'Yes',
	no: 'No',
	/** Sentences with a link in the middle: text before, link, text after. */
	upNext: {
		empty: ["You're all caught up. Follow shows from ", '.'],
		mark: (what: string) => `Mark ${what} watched`
	},
	upcoming: {
		empty: 'Nothing airing in the next 30 days for the shows you follow.',
		inDays: (n: number) => (n === 1 ? 'Tomorrow' : `In ${n} days`)
	},
	library: {
		search: 'Search library', kind: 'Kind', all: 'All', any: 'Any', stars: 'Stars', followed: 'Followed',
		archived: 'Archived', sort: 'Sort', name: 'Name', lastWatched: 'Last watched', apply: 'Apply', clear: 'Clear',
		count: (n: number) => `${n} title${s(n)}`,
		watches: (n: number) => (n === 0 ? 'not watched' : `${n} watch${es(n)}`),
		noMatch: 'Nothing matches these filters.',
		empty: ['Your library is empty. Add titles from ', '.'],
		starsRead: (n: number) => `${n} stars,`
	},
	watchlist: {
		empty: ['Nothing on your watchlist. Add titles from ', '.'],
		watched: 'Watched', remove: 'Remove',
		removeTitle: (name: string) => `Remove ${name} from watchlist`
	},
	search: {
		notConfigured: ['TMDB not configured. Set ', ' and restart the app to search and add titles.'],
		label: 'Search TMDB', placeholder: 'Movie or series name', button: 'Search',
		noResults: (q: string) => `No results for “${q}”.`,
		inLibrary: 'In library ›', watched: 'Watched', following: 'Following', onWatchlist: 'On watchlist',
		watchlist: 'Watchlist', follow: 'Follow'
	},
	seen: {
		title: 'Seen it?',
		intro: 'Pick a type and a genre, then say which titles you have seen. The best-known ones come first, and you can stop whenever you like.',
		medium: 'Type', genre: 'Genre',
		/** TMDB genre id -> name. */
		genres: { 28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Science fiction', 53: 'Thriller', 10752: 'War', 37: 'Western', 10759: 'Action & adventure', 10762: 'Kids', 10764: 'Reality', 10765: 'Sci-fi & fantasy', 10766: 'Soap', 10768: 'War & politics' } as Record<number, string>,
		seen: 'Seen', seenAll: 'Seen all', partly: 'Partly', notSeen: 'Not seen',
		seriesHint: '“Seen all” ticks every aired episode. “Partly” opens the series so you can tick yours.',
		tally: (seen: number, notSeen: number) => `${seen} seen · ${notSeen} not seen`,
		undo: 'Undo', stop: 'Stop', loading: 'Loading more titles…', retry: 'Try again',
		done: 'You have been through every title in this genre.', otherGenre: 'Pick another genre',
		notSaved: (name: string, e: string) => `“${name}” was not saved: ${e}`,
		loadFailed: 'The next titles could not be loaded.', noConnection: 'the app could not be reached'
	},
	title: {
		status: {
			'Returning Series': 'Returning Series', Ended: 'Ended', Canceled: 'Canceled',
			'In Production': 'In Production', Planned: 'Planned', Pilot: 'Pilot'
		} as Record<string, string>,
		following: '✓ Following', follow: 'Follow', archived: 'Archived', archive: 'Archive',
		onWatchlist: '✓ On watchlist', addWatchlist: '+ Watchlist',
		lastSynced: (at: string) => `Last synced ${at} UTC`, neverSynced: 'Never synced',
		refresh: '↻ Refresh', refreshing: 'Refreshing…',
		notWatched: 'Not watched yet.',
		watchedTimes: (n: number, last: string | null) => `Watched ${n}×${last ? ` · last ${last}` : ''}`,
		markWatched: 'Mark watched', watchedAgain: 'Watched again', unmarkLatest: 'Unmark latest',
		noEpisodes: 'No episodes yet. Try ↻ Refresh.',
		specials: 'Specials', season: (n: number) => `Season ${n}`,
		markSeason: (n: number) => `✓ Mark season watched (${n})`,
		markSpecials: (n: number) => `✓ Mark all specials watched (${n})`,
		anime: 'Anime',
		auto: (detected: boolean) => `Auto (${detected ? 'yes' : 'no'})`
	},
	episode: {
		watched: (code: string) => `${code} watched`,
		tba: 'TBA', noAirDate: 'No air date', airs: (date: string) => `Airs ${date}`,
		watchedTimes: (n: number) => `watched ${n}×`,
		more: (code: string) => `More actions for ${code}`,
		upToHere: 'Mark up to here',
		confirmRemove: (date: string) => `Remove your TV Time watch from ${date}?`
	},
	stars: {
		label: 'Rating',
		rate: (n: number) => `Rate ${n} star${s(n)}`,
		clear: (n: number) => `Clear rating (${n} star${s(n)})`
	},
	settings: {
		language: 'Language',
		tvtime: 'TV Time import',
		importHint:
			'Choose the TV Time data export you saved: the .zip file, or the .csv files inside it. If you had two accounts, choose both .zip files. Running it again never creates duplicates.',
		importFile: 'TV Time export',
		importButton: 'Import',
		importNoTmdb: ['Set ', ' and restart the app before importing.'],
		reading: 'Sending the file…',
		running: (done: number, total: number) => `Importing: ${done} of ${total} titles looked up. This can take several minutes; you can keep using the app.`,
		preparing: 'Getting ready…',
		done: 'Import complete.',
		report: {
			shows: 'Shows', episodes: 'Episode watches', movies: 'Movies', watchlist: 'Added to the watchlist',
			existing: 'Watches already there', toFix: (n: number) => `${n} to fix`
		},
		noShowId: (n: number) => `${n} watch${es(n)} could not be imported: the export does not say which show they belong to.`,
		failed: 'Nothing was imported.',
		fixImports: 'Fix imports',
		open: (n: number) => `${n} open`, allFixed: 'all fixed',
		data: 'Your data',
		oneFile: 'Everything lives in one SQLite file:',
		backup: ['To back up, stop the app and copy that file (plus any ', ' file next to it) to another disk. The export below is a readable JSON copy of every table (titles, seasons, episodes, watches, watchlist and import issues) that you can download any time.'],
		export: 'Download export (JSON)',
		credits: 'Credits',
		tmdb: 'This product uses the TMDB API but is not endorsed or certified by TMDB.',
		tmdbUse: 'Titles, pictures and air dates come from TMDB.'
	},
	importErrors: {
		noFile: 'Choose your TV Time export first.',
		notExport: 'This is not a TV Time export: tracking-prod-records-v2.csv was not found in it.',
		badZip: 'This .zip file could not be read.',
		tooMany: 'Choose one or two .zip files, or the .csv files of one export.',
		tooBig: 'This export is too large.',
		unreadable: (detail: string) => `The TV Time export could not be read: ${detail}`,
		running: 'An import is already running.',
		apiKey: 'TMDB rejected the API key. Check TMDB_API_KEY, then restart the app.',
		network: 'TMDB could not be reached. Check the internet connection and try again.',
		unexpected: (detail: string) => `Unexpected error: ${detail}`
	},
	fix: {
		title: 'Fix imports', back: '‹ Settings',
		shows: 'Shows', movies: 'Movies', episodes: 'Episodes',
		showsHint: 'TV Time shows TMDB could not find. Pick the right series; its watches get linked.',
		moviesHint: 'Movies without a single exact match. Pick one; its watches get linked.',
		episodesHint: 'Watched episodes whose numbering differs on TMDB (anime absolute numbering, specials…). Map them with a target season and an offset.',
		dismiss: 'Dismiss', searchTmdb: 'Search TMDB',
		searchSeries: 'TMDB series search', searchMovie: 'TMDB movie search',
		notConfigured: ['TMDB not configured: show and movie issues can only be dismissed until ', ' is set.'],
		none: 'No open import issues. Everything from TV Time is linked.',
		noSeries: (q: string) => `No series found for “${q}”.`,
		noMovies: (q: string) => `No movies found for “${q}”.`,
		candidates: 'Candidates', libraryTitle: 'Library title:',
		showFirst: 'This show is not in the library yet. Fix the show issue first.',
		pick: 'Pick', pickTitle: (name: string) => `Pick ${name}`,
		unmatched: (name: string, season: number | null, n: number) =>
			`${name} ${season === null ? 'no season number' : `S${season}`} — ${n} unmatched episode${s(n)}`,
		targetSeason: 'Target season', offset: 'Offset', decrease: 'Decrease offset', increase: 'Increase offset',
		raw: 'Raw', tmdbSeasons: 'TMDB seasons:', preview: 'Preview',
		noSuchEpisode: 'no such episode', noneLeft: 'No unlinked watches left.', apply: 'Apply',
		wholeNumbers: 'Season and offset must be whole numbers.',
		previewFailed: (e: string) => `Preview failed: ${e}`,
		fixed: (label: string) => `Fixed: ${label}`,
		linked: (n: number, left: number) =>
			`Linked ${n} watch${es(n)}${left ? `; ${left} watch${es(left)} still unmatched` : ''}.`,
		dismissed: 'Dismissed.'
	},
	errors: {
		episodeNotFound: 'Episode not found', titleNotFound: 'Title not found', seasonNotFound: 'Season not found',
		notOnWatchlist: 'Not on the watchlist', onlyMovies: 'Only movies can be marked watched here',
		onlySeriesFollow: 'Only series can be followed', onlySeriesRefresh: 'Only series can be refreshed',
		notMovie: 'Not a movie', tmdbNotConfigured: 'TMDB not configured',
		tmdbSearch: (e: string) => `TMDB search failed: ${e}`, tmdbRequest: (e: string) => `TMDB request failed: ${e}`,
		refresh: (e: string) => `Refresh failed: ${e}`, fix: (e: string) => `Fix failed: ${e}`,
		issueNotFound: 'Issue not found (already fixed?)',
		issueNoShow: 'Issue not found, or its show is not in the library yet'
	}
};

export type Messages = typeof en;

const fr: Messages = {
	nav: {
		main: 'Principal', upNext: 'À voir', upcoming: 'À venir', library: 'Titres', watchlist: 'Ma liste',
		seen: 'Déjà vu', search: 'Chercher', settings: 'Réglages',
		openIssues: (n) => `(${n} import${p(n)} à corriger)`
	},
	kind: { movie: 'Film', series: 'Série', anime: 'Animé' },
	kinds: { movies: 'Films', series: 'Séries', anime: 'Animés' },
	yes: 'Oui',
	no: 'Non',
	upNext: {
		empty: ['Tu es à jour. Trouve des séries à suivre dans ', '.'],
		mark: (what) => `Marquer ${what} comme vu`
	},
	upcoming: {
		empty: 'Aucun épisode dans les 30 prochains jours pour les séries que tu suis.',
		inDays: (n) => (n === 1 ? 'Demain' : `Dans ${n} jours`)
	},
	library: {
		search: 'Chercher dans mes titres', kind: 'Type', all: 'Tous', any: 'Peu importe', stars: 'Étoiles', followed: 'Suivi',
		archived: 'Archivé', sort: 'Tri', name: 'Nom', lastWatched: 'Vu récemment', apply: 'Appliquer', clear: 'Effacer',
		count: (n) => `${n} titre${p(n)}`,
		watches: (n) => (n === 0 ? 'pas vu' : `${n} visionnage${p(n)}`),
		noMatch: 'Aucun titre ne correspond à ces filtres.',
		empty: ["Tu n'as pas encore de titres. Ajoutes-en depuis ", '.'],
		starsRead: (n) => `${n} étoile${p(n)},`
	},
	watchlist: {
		empty: ['Ta liste est vide. Ajoute des titres depuis ', '.'],
		watched: 'Vu', remove: 'Retirer',
		removeTitle: (name) => `Retirer ${name} de ma liste`
	},
	search: {
		notConfigured: ["TMDB n'est pas configuré. Renseigne ", " et redémarre l'app pour chercher et ajouter des titres."],
		label: 'Chercher sur TMDB', placeholder: 'Nom du film ou de la série', button: 'Chercher',
		noResults: (q) => `Aucun résultat pour « ${q} ».`,
		inLibrary: 'Dans mes titres ›', watched: 'Vu', following: 'Suivie', onWatchlist: 'Dans ma liste',
		watchlist: 'Ma liste', follow: 'Suivre'
	},
	seen: {
		title: 'Déjà vu ?',
		intro: "Choisis un type et un genre, puis indique les titres que tu as vus. Les plus connus viennent d'abord, et tu peux t'arrêter quand tu veux.",
		medium: 'Type', genre: 'Genre',
		genres: { 28: 'Action', 12: 'Aventure', 16: 'Animation', 35: 'Comédie', 80: 'Policier', 99: 'Documentaire', 18: 'Drame', 10751: 'Famille', 14: 'Fantastique', 36: 'Histoire', 27: 'Horreur', 10402: 'Musique', 9648: 'Mystère', 10749: 'Romance', 878: 'Science-fiction', 53: 'Thriller', 10752: 'Guerre', 37: 'Western', 10759: 'Action et aventure', 10762: 'Enfants', 10764: 'Téléréalité', 10765: 'Science-fiction et fantastique', 10766: 'Feuilleton', 10768: 'Guerre et politique' },
		seen: 'Vu', seenAll: 'Tout vu', partly: 'En partie', notSeen: 'Pas vu',
		seriesHint: '«\u00a0Tout vu\u00a0» coche tous les épisodes déjà diffusés. «\u00a0En partie\u00a0» ouvre la fiche pour cocher les tiens.',
		tally: (seen, notSeen) => `${seen} vu${p(seen)} · ${notSeen} pas vu${p(notSeen)}`,
		undo: 'Annuler', stop: 'Arrêter', loading: 'Chargement des titres suivants…', retry: 'Réessayer',
		done: 'Tu as parcouru tous les titres de ce genre.', otherGenre: 'Choisir un autre genre',
		notSaved: (name, e) => `« ${name} » n'a pas été enregistré : ${e}`,
		loadFailed: "Les titres suivants n'ont pas pu être chargés.", noConnection: "l'app est injoignable"
	},
	title: {
		status: {
			'Returning Series': 'En cours', Ended: 'Terminée', Canceled: 'Annulée',
			'In Production': 'En production', Planned: 'Prévue', Pilot: 'Pilote'
		},
		following: '✓ Suivie', follow: 'Suivre', archived: 'Archivée', archive: 'Archiver',
		onWatchlist: '✓ Dans ma liste', addWatchlist: '+ Ma liste',
		lastSynced: (at) => `Dernière mise à jour ${at} UTC`, neverSynced: 'Jamais mise à jour',
		refresh: '↻ Actualiser', refreshing: 'Actualisation…',
		notWatched: 'Pas encore vu.',
		watchedTimes: (n, last) => `Vu ${n}×${last ? ` · dernière fois ${last}` : ''}`,
		markWatched: 'Marquer comme vu', watchedAgain: 'Revu', unmarkLatest: 'Annuler le dernier',
		noEpisodes: 'Pas encore d’épisodes. Essaie ↻ Actualiser.',
		specials: 'Épisodes spéciaux', season: (n) => `Saison ${n}`,
		markSeason: (n) => `✓ Marquer la saison comme vue (${n})`,
		markSpecials: (n) => `✓ Marquer tous les spéciaux comme vus (${n})`,
		anime: 'Animé',
		auto: (detected) => `Auto (${detected ? 'oui' : 'non'})`
	},
	episode: {
		watched: (code) => `${code} vu`,
		tba: 'Titre à venir', noAirDate: 'Pas de date', airs: (date) => `Diffusion le ${date}`,
		watchedTimes: (n) => `vu ${n}×`,
		more: (code) => `Autres actions pour ${code}`,
		upToHere: "Marquer jusqu'ici",
		confirmRemove: (date) => `Supprimer ton visionnage TV Time du ${date} ?`
	},
	stars: {
		label: 'Note',
		rate: (n) => `Donner ${n} étoile${p(n)}`,
		clear: (n) => `Effacer la note (${n} étoile${p(n)})`
	},
	settings: {
		language: 'Langue',
		tvtime: 'Import TV Time',
		importHint:
			"Choisis l'export de données TV Time que tu as gardé : le fichier .zip, ou les fichiers .csv qu'il contient. Si tu avais deux comptes, choisis les deux fichiers .zip. Relancer l'import ne crée jamais de doublons.",
		importFile: 'Export TV Time',
		importButton: 'Importer',
		importNoTmdb: ['Renseigne ', " et redémarre l'app avant d'importer."],
		reading: 'Envoi du fichier…',
		running: (done, total) => `Import en cours : ${done} titre${p(done)} sur ${total}. Cela peut prendre plusieurs minutes, tu peux continuer à utiliser l'app.`,
		preparing: 'Préparation…',
		done: 'Import terminé.',
		report: {
			shows: 'Séries', episodes: 'Épisodes vus', movies: 'Films', watchlist: 'Ajoutés à ma liste',
			existing: 'Visionnages déjà présents', toFix: (n) => `${n} à corriger`
		},
		noShowId: (n) => `${n} visionnage${p(n)} non importé${p(n)} : l'export n'indique pas la série.`,
		failed: "Rien n'a été importé.",
		fixImports: 'Corriger les imports',
		open: (n) => `${n} à corriger`, allFixed: 'tout est bon',
		data: 'Tes données',
		oneFile: 'Tout est dans un seul fichier SQLite :',
		backup: ["Pour faire une sauvegarde, arrête l'app et copie ce fichier (et le fichier ", " à côté, s'il existe) sur un autre disque. L'export ci-dessous est une copie JSON lisible de toutes les données (titres, saisons, épisodes, visionnages, liste et imports à corriger), à télécharger quand tu veux."],
		export: "Télécharger l'export (JSON)",
		credits: 'Crédits',
		tmdb: "Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.",
		tmdbUse: 'Les titres, les images et les dates de diffusion viennent de TMDB.'
	},
	importErrors: {
		noFile: "Choisis d'abord ton export TV Time.",
		notExport: "Ce n'est pas un export TV Time : il ne contient pas tracking-prod-records-v2.csv.",
		badZip: "Impossible de lire ce fichier .zip.",
		tooMany: "Choisis un ou deux fichiers .zip, ou les fichiers .csv d'un seul export.",
		tooBig: 'Cet export est trop volumineux.',
		unreadable: (detail) => `Impossible de lire l'export TV Time : ${detail}`,
		running: 'Un import est déjà en cours.',
		apiKey: "TMDB a refusé la clé. Vérifie TMDB_API_KEY, puis redémarre l'app.",
		network: 'TMDB est injoignable. Vérifie la connexion internet et réessaie.',
		unexpected: (detail) => `Erreur inattendue : ${detail}`
	},
	fix: {
		title: 'Corriger les imports', back: '‹ Réglages',
		shows: 'Séries', movies: 'Films', episodes: 'Épisodes',
		showsHint: 'Séries TV Time introuvables sur TMDB. Choisis la bonne série : ses visionnages y seront rattachés.',
		moviesHint: 'Films sans correspondance exacte unique. Choisis le bon : ses visionnages y seront rattachés.',
		episodesHint: "Épisodes vus dont la numérotation est différente sur TMDB (animés numérotés en continu, épisodes spéciaux…). Indique la saison cible et le décalage.",
		dismiss: 'Ignorer', searchTmdb: 'Chercher sur TMDB',
		searchSeries: 'Chercher une série sur TMDB', searchMovie: 'Chercher un film sur TMDB',
		notConfigured: ["TMDB n'est pas configuré : les séries et les films peuvent seulement être ignorés tant que ", " n'est pas renseigné."],
		none: 'Aucun import à corriger. Tout ce qui vient de TV Time est rattaché.',
		noSeries: (q) => `Aucune série trouvée pour « ${q} ».`,
		noMovies: (q) => `Aucun film trouvé pour « ${q} ».`,
		candidates: 'Propositions', libraryTitle: 'Dans mes titres :',
		showFirst: "Cette série n'est pas encore dans tes titres. Corrige d'abord la série.",
		pick: 'Choisir', pickTitle: (name) => `Choisir ${name}`,
		unmatched: (name, season, n) =>
			`${name} ${season === null ? 'sans numéro de saison' : `S${season}`} — ${n} épisode${p(n)} non rattaché${p(n)}`,
		targetSeason: 'Saison cible', offset: 'Décalage', decrease: 'Diminuer le décalage', increase: 'Augmenter le décalage',
		raw: 'TV Time', tmdbSeasons: 'Saisons TMDB :', preview: 'Aperçu',
		noSuchEpisode: "cet épisode n'existe pas", noneLeft: 'Plus aucun visionnage à rattacher.', apply: 'Appliquer',
		wholeNumbers: 'La saison et le décalage doivent être des nombres entiers.',
		previewFailed: (e) => `Aperçu impossible : ${e}`,
		fixed: (label) => `Corrigé : ${label}`,
		linked: (n, left) =>
			`${n} visionnage${p(n)} rattaché${p(n)}${left ? `, ${left} encore à corriger` : ''}.`,
		dismissed: 'Ignoré.'
	},
	errors: {
		episodeNotFound: 'Épisode introuvable', titleNotFound: 'Titre introuvable', seasonNotFound: 'Saison introuvable',
		notOnWatchlist: "Ce titre n'est pas dans ta liste", onlyMovies: 'Seuls les films peuvent être marqués comme vus ici',
		onlySeriesFollow: 'Seules les séries peuvent être suivies', onlySeriesRefresh: 'Seules les séries peuvent être actualisées',
		notMovie: "Ce n'est pas un film", tmdbNotConfigured: "TMDB n'est pas configuré",
		tmdbSearch: (e) => `La recherche TMDB a échoué : ${e}`, tmdbRequest: (e) => `La requête TMDB a échoué : ${e}`,
		refresh: (e) => `L'actualisation a échoué : ${e}`, fix: (e) => `La correction a échoué : ${e}`,
		issueNotFound: 'Import introuvable (déjà corrigé ?)',
		issueNoShow: "Import introuvable, ou sa série n'est pas encore dans tes titres"
	}
};

export const messages: Record<Lang, Messages> = { en, fr };

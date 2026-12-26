import type { Lang } from './i18n';

const pad = (n: number) => String(n).padStart(2, '0');
const DAYS: Record<Lang, string[]> = {
	en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
	fr: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']
};
const MONTHS: Record<Lang, string[]> = {
	en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
	fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']
};

/** 'S02E05'; an unknown number (raw TV Time rows with an empty s_no/ep_no) shows as '??'. */
export function epCode(season: number | null, episode: number | null): string {
	return `S${season === null ? '??' : pad(season)}E${episode === null ? '??' : pad(episode)}`;
}

/**
 * 'YYYY-MM-DD' → 'Wed 25 Nov' or 'mer. 25 nov.' (plus ' 2027' when the year differs from `refYear`).
 * Built by hand so server and browser render identical text.
 */
export function shortDate(date: string, refYear?: number, lang: Lang = 'en'): string {
	const d = new Date(`${date}T00:00:00Z`);
	if (Number.isNaN(d.getTime())) return date;
	const s = `${DAYS[lang][d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]}`;
	return refYear !== undefined && d.getUTCFullYear() !== refYear ? `${s} ${d.getUTCFullYear()}` : s;
}

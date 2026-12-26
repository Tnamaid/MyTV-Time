import { describe, expect, it } from 'vitest';
import { shortDate } from '../../src/lib/format';
import { messages, pickLang } from '../../src/lib/i18n';

describe('pickLang', () => {
	it('the saved choice wins over the browser', () => {
		expect(pickLang('en', 'fr-FR,fr;q=0.9')).toBe('en');
	});
	it('falls back to the first supported browser language, by preference', () => {
		expect(pickLang(undefined, 'fr-FR,fr;q=0.9,en;q=0.8')).toBe('fr');
		expect(pickLang(undefined, 'de-DE,fr;q=0.5,en;q=0.8')).toBe('en');
		expect(pickLang('xx', 'fr;q=0,en')).toBe('en');
	});
	it('is English when nothing matches', () => {
		expect(pickLang(undefined, null)).toBe('en');
		expect(pickLang(undefined, 'de,es;q=0.5')).toBe('en');
	});
});

it('dates and plurals follow the language', () => {
	expect(shortDate('2026-11-25', 2026)).toBe('Wed 25 Nov');
	expect(shortDate('2026-11-25', 2025, 'fr')).toBe('mer. 25 nov. 2026');
	expect([0, 1, 2].map(messages.fr.library.count)).toEqual(['0 titre', '1 titre', '2 titres']);
	expect([0, 1, 2].map(messages.en.library.count)).toEqual(['0 titles', '1 title', '2 titles']);
});

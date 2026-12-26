import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { mergeExports } from '../../src/lib/server/import/merge';
import { parseExport } from '../../src/lib/server/import/parse';
import { readUploads, type UploadProblem } from '../../src/lib/server/import/upload';

const dir = (n: 1 | 2) => `tests/fixtures/tvtime/export${n}`;
const csvs = (n: 1 | 2, prefix = '') =>
	Object.fromEntries(readdirSync(dir(n)).map((f) => [prefix + f, new Uint8Array(readFileSync(join(dir(n), f)))]));
const zip = (files: Record<string, Uint8Array>, name = 'export.zip') => new File([zipSync(files) as BlobPart], name);
const loose = (files: Record<string, Uint8Array>) => Object.entries(files).map(([n, b]) => new File([b as BlobPart], n));

const one = mergeExports(parseExport(dir(1), 'tvtime1'));
const both = mergeExports(parseExport(dir(1), 'tvtime1'), parseExport(dir(2), 'tvtime2'));
const refused = (files: File[], problem: UploadProblem) => expect(readUploads(files)).rejects.toMatchObject({ problem });

describe('readUploads', () => {
	it('one export: a zip, a zip with a folder and other files, or its loose CSVs', async () => {
		const junk = { 'data/photo.jpg': new Uint8Array([1]), '__MACOSX/data/._followed_tv_show.csv': new Uint8Array([1]) };
		expect(one.episodeWatches.length).toBeGreaterThan(0);
		expect(await readUploads([zip(csvs(1))])).toEqual(one);
		expect(await readUploads([zip({ ...csvs(1, 'data/'), ...junk })])).toEqual(one);
		expect(await readUploads(loose(csvs(1)))).toEqual(one);
	});
	it('two exports: any order, or both in one zip; the latest used account wins', async () => {
		expect(await readUploads([zip(csvs(1)), zip(csvs(2))])).toEqual(both);
		expect(await readUploads([zip(csvs(2)), zip(csvs(1))])).toEqual(both);
		expect(await readUploads([zip({ ...csvs(2, 'a/'), ...csvs(1, 'b/') })])).toEqual(both);
	});
	it('refuses anything else, saying why', async () => {
		await refused([], 'noFile');
		await refused([new File([], '')], 'noFile');
		await refused([new File(['not a zip'], 'x.zip')], 'badZip');
		await refused([zip({ 'a.csv': new Uint8Array([1]) })], 'notExport');
		await refused([zip(csvs(1)), zip(csvs(2)), zip(csvs(1))], 'tooMany');
		await refused([new File(['a,b\n1,2\n'], 'tracking-prod-records-v2.csv')], 'unreadable');
	});
});

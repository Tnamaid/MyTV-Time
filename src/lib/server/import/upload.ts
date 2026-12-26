import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { mergeExports, type ImportBundle } from './merge';
import { EXPORT_FILES, WATCHES_FILE, parseExport, type ParsedExport } from './parse';

export type UploadProblem = 'noFile' | 'notExport' | 'badZip' | 'tooMany' | 'tooBig' | 'unreadable';

/** The uploaded files are not a usable TV Time export. `detail` is the parser's own message. */
export class UploadError extends Error {
	constructor(
		public problem: UploadProblem,
		public detail = ''
	) {
		super(detail ? `${problem}: ${detail}` : problem);
	}
}

/** Largest single CSV accepted once unzipped (a real one is a few MB). */
const MAX_CSV_BYTES = 200 * 1024 * 1024;

/** One export: its CSV files by name. */
type Csvs = Map<string, Uint8Array>;

const wanted = new Set<string>(EXPORT_FILES);
const baseName = (path: string) => path.split(/[/\\]/).at(-1)!;

/** The exports in a zip: one per folder holding the watches file, so a zip of two exports works too. */
function exportsInZip(data: Uint8Array): Csvs[] {
	let files: Record<string, Uint8Array>;
	try {
		files = unzipSync(data, {
			filter: (f) => {
				if (!wanted.has(baseName(f.name))) return false;
				if (f.originalSize > MAX_CSV_BYTES) throw new UploadError('tooBig');
				return true;
			}
		});
	} catch (e) {
		if (e instanceof UploadError) throw e;
		throw new UploadError('badZip');
	}
	const byFolder = new Map<string, Csvs>();
	for (const [path, bytes] of Object.entries(files)) {
		const name = baseName(path);
		const folder = path.slice(0, -name.length);
		if (!byFolder.has(folder)) byFolder.set(folder, new Map());
		byFolder.get(folder)!.set(name, bytes);
	}
	return [...byFolder.values()].filter((csvs) => csvs.has(WATCHES_FILE));
}

/** parseExport reads a folder: give it a temporary one, removed right after. */
function parseCsvs(csvs: Csvs): ParsedExport {
	const dir = mkdtempSync(join(tmpdir(), 'tvtime-'));
	try {
		for (const [name, bytes] of csvs) writeFileSync(join(dir, name), bytes);
		return parseExport(dir, 'tvtime1');
	} catch (e) {
		throw new UploadError('unreadable', e instanceof Error ? e.message : String(e));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

/** Date of the last thing logged in an export; '' when it holds no watch. */
const lastActivity = (e: ParsedExport) =>
	[...e.episodes.map((w) => w.watchedAt), ...e.movies.map((m) => m.createdAt)].reduce((a, b) => (a > b ? a : b), '');

/**
 * Files picked in Settings -> a bundle ready for runImport. Accepts one or two exports, as .zip
 * files, or the loose .csv files of a single export. With two, the most recently used account is
 * the one whose followed/archived flags win (mergeExports gives precedence to tvtime2).
 */
export async function readUploads(files: File[]): Promise<ImportBundle> {
	const given = files.filter((f) => f.size > 0);
	if (!given.length) throw new UploadError('noFile');

	const found: Csvs[] = [];
	const loose: Csvs = new Map();
	for (const f of given) {
		const bytes = new Uint8Array(await f.arrayBuffer());
		if (/\.zip$/i.test(f.name)) found.push(...exportsInZip(bytes));
		else if (wanted.has(baseName(f.name))) loose.set(baseName(f.name), bytes);
	}
	if (loose.has(WATCHES_FILE)) found.push(loose);
	if (!found.length) throw new UploadError('notExport');
	if (found.length > 2) throw new UploadError('tooMany');

	const parsed = found.map(parseCsvs).sort((a, b) => (lastActivity(a) < lastActivity(b) ? -1 : 1));
	return mergeExports(...parsed.map((e, i) => ({ ...e, source: i === 0 ? ('tvtime1' as const) : ('tvtime2' as const) })));
}

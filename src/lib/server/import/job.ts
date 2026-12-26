import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, type Db } from '../db/client';
import { TmdbError } from '../tmdb/client';
import type { ImportBundle } from './merge';
import { runImport, type ImportReport, type ImportTmdb } from './resolve';

export type ImportProblem = { code: 'apiKey' | 'network' | 'unexpected'; detail: string };
export type ImportJob =
	| { status: 'running'; done: number; total: number }
	| { status: 'done'; report: ImportReport }
	| { status: 'failed'; problem: ImportProblem };

const METHODS = ['findByTvdb', 'getShow', 'getSeason', 'getMovie', 'searchMovie', 'getEpisodeExternalIds'] as const;

/** The replay asked for something the rehearsal had not looked up (the library changed meanwhile). */
class CacheMiss extends Error {}

/** `live` remembers every answer (and error) of `tmdb`; `replay` only gives those back, without any I/O. */
function recorder(tmdb: ImportTmdb): { live: ImportTmdb; replay: ImportTmdb } {
	const answers = new Map<string, Promise<unknown>>();
	const build = (onMiss: (call: () => Promise<unknown>, key: string) => Promise<unknown>) =>
		Object.fromEntries(
			METHODS.map((name) => [
				name,
				(...args: unknown[]) => {
					const key = JSON.stringify([name, ...args]);
					const call = () => (tmdb[name] as (...a: unknown[]) => Promise<unknown>).apply(tmdb, args);
					return answers.get(key) ?? onMiss(call, key);
				}
			])
		) as unknown as ImportTmdb;
	return {
		live: build((call, key) => {
			const answer = call();
			answers.set(key, answer);
			return answer;
		}),
		replay: build((_call, key) => Promise.reject(new CacheMiss(key)))
	};
}

const MAX_TRIES = 5;

/**
 * runImport for a running app. Looking titles up takes minutes, and runImport keeps a transaction
 * open all along, which nobody else may write through. So the run is first rehearsed on a
 * temporary copy of the database, then replayed on the real one with the recorded TMDB answers:
 * with no I/O to wait for, the replay finishes before the server handles anything else.
 */
export async function importWhileServing(
	db: Db,
	tmdb: ImportTmdb,
	bundle: ImportBundle,
	onProgress?: (done: number, total: number) => void
): Promise<ImportReport> {
	const { live, replay } = recorder(tmdb);
	for (let attempt = 1; ; attempt++) {
		const dir = mkdtempSync(join(tmpdir(), 'import-'));
		try {
			const path = join(dir, 'copy.db');
			await db.$client.backup(path);
			const copy = openDb(path);
			try {
				await runImport(copy, live, bundle, { dryRun: true, onProgress });
			} finally {
				copy.$client.close();
			}
		} finally {
			rmSync(dir, { recursive: true, force: true });
		}
		try {
			return await runImport(db, replay, bundle, { dryRun: false });
		} catch (e) {
			// Rehearse again on the changed library; only what is missing gets looked up.
			if (!(e instanceof CacheMiss) || attempt >= MAX_TRIES) throw e;
		}
	}
}

function problemOf(e: unknown): ImportProblem {
	const detail = e instanceof Error ? e.message : String(e);
	if (e instanceof TmdbError && (e.status === 401 || e.status === 403)) return { code: 'apiKey', detail };
	if (e instanceof TmdbError && e.status === 0) return { code: 'network', detail };
	return { code: 'unexpected', detail };
}

// One import at a time, kept in memory: a restart forgets it, and nothing was written unless it was done.
let job: ImportJob | null = null;

export const currentImport = (): ImportJob | null => job;

/** Start an import in the background. False if one is already running. */
export function startImport(db: Db, tmdb: ImportTmdb, bundle: ImportBundle): boolean {
	if (job?.status === 'running') return false;
	job = { status: 'running', done: 0, total: 0 };
	void importWhileServing(db, tmdb, bundle, (done, total) => (job = { status: 'running', done, total })).then(
		(report) => (job = { status: 'done', report }),
		(e) => {
			console.error('[import] failed, nothing was written:', e);
			job = { status: 'failed', problem: problemOf(e) };
		}
	);
	return true;
}

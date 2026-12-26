<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import TmdbLogo from '#lib/components/TmdbLogo.svelte';
	import { messages } from '#lib/i18n.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const m = $derived(messages[page.data.lang]);

	// openIssues comes from the root layout load.
	const open = $derived(data.openIssues);
	const job = $derived(data.importJob);
	const running = $derived(job?.status === 'running');
	let sending = $state(false);

	// Follow a running import.
	$effect(() => {
		if (!running) return;
		const timer = setInterval(() => void invalidateAll(), 2000);
		return () => clearInterval(timer);
	});

	const languages = [
		{ value: 'en', label: 'English' },
		{ value: 'fr', label: 'Français' }
	];
</script>

<svelte:head><title>{m.nav.settings} · MyTV-Time</title></svelte:head>

<h1 class="page-title">{m.nav.settings}</h1>

{#if form?.message}<p class="error-banner" role="alert">{form.message}</p>{/if}

<section class="panel">
	<h2 id="language">{m.settings.language}</h2>
	<form method="POST" action="?/language" class="languages" role="group" aria-labelledby="language" use:enhance>
		{#each languages as l (l.value)}
			<button class="btn" class:on={data.lang === l.value} name="lang" value={l.value} lang={l.value} aria-pressed={data.lang === l.value}>
				{l.label}
			</button>
		{/each}
	</form>
</section>

<section class="panel">
	<h2>{m.settings.tvtime}</h2>
	{#if !data.tmdbConfigured}
		<p>{m.settings.importNoTmdb[0]}<code>TMDB_API_KEY</code>{m.settings.importNoTmdb[1]}</p>
	{:else if job?.status === 'running'}
		<div role="status">
			<p>{job.total ? m.settings.running(job.done, job.total) : m.settings.preparing}</p>
			<progress max={job.total || 1} value={job.done} aria-label={m.settings.tvtime}></progress>
		</div>
	{:else}
		{#if job?.status === 'done'}
			{@const r = job.report}
			{@const noShow = r.sanity.rowStats.tvtime1.noShowId + r.sanity.rowStats.tvtime2.noShowId}
			<div class="report" role="status">
				<p><strong>{m.settings.done}</strong></p>
				<dl>
					{#each [
						{ label: m.settings.report.shows, n: r.shows, bad: r.showsUnmatched },
						{ label: m.settings.report.episodes, n: r.episodeWatches, bad: r.episodeWatchesUnmatched },
						{ label: m.settings.report.movies, n: r.movies, bad: r.moviesUnmatched },
						{ label: m.settings.report.watchlist, n: r.watchlist, bad: 0 },
						{ label: m.settings.report.existing, n: r.skippedExisting, bad: 0 }
					] as line (line.label)}
						<dt>{line.label}</dt>
						<dd>{line.n}{line.bad ? ` (${m.settings.report.toFix(line.bad)})` : ''}</dd>
					{/each}
				</dl>
				{#if noShow}<p class="muted">{m.settings.noShowId(noShow)}</p>{/if}
			</div>
		{:else if job?.status === 'failed'}
			{@const text = m.importErrors[job.problem.code]}
			<p class="error-banner" role="alert">
				{m.settings.failed} {typeof text === 'function' ? text(job.problem.detail) : text}
			</p>
		{/if}
		<p class="muted">{m.settings.importHint}</p>
		<form
			method="POST"
			action="?/import"
			enctype="multipart/form-data"
			class="import"
			use:enhance={() => {
				sending = true;
				return async ({ update }) => {
					await update();
					sending = false;
				};
			}}
		>
			<input type="file" name="files" accept=".zip,.csv" multiple required aria-label={m.settings.importFile} />
			<button class="btn primary" disabled={sending}>{sending ? m.settings.reading : m.settings.importButton}</button>
		</form>
	{/if}
	<a class="row" href="/fix-imports">
		<span>{m.settings.fixImports}</span>
		<span class="badge" class:warn={open > 0}>{open > 0 ? m.settings.open(open) : m.settings.allFixed}</span>
	</a>
</section>

<section class="panel">
	<h2>{m.settings.data}</h2>
	<p>{m.settings.oneFile}</p>
	<p><code>{data.dbPath}</code></p>
	<p class="muted">{m.settings.backup[0]}<code>-wal</code>{m.settings.backup[1]}</p>
	<a class="btn primary" href="/settings/export" download>{m.settings.export}</a>
</section>

<section class="panel">
	<h2>{m.settings.credits}</h2>
	<div class="credits">
		<TmdbLogo />
		<div>
			<p>{m.settings.tmdb}</p>
			<p class="muted">{m.settings.tmdbUse}</p>
		</div>
	</div>
</section>

<style>
	.panel {
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: var(--radius);
		padding: 1rem;
		margin-bottom: 1rem;
		max-width: 640px;
	}

	h2 {
		font-size: 1rem;
		margin-bottom: 0.5rem;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.06em;
		font-size: 0.8rem;
	}

	p {
		margin: 0 0 0.6rem;
	}

	.muted {
		color: var(--muted);
		font-size: 0.9rem;
	}

	code {
		overflow-wrap: anywhere;
		font-size: 0.9rem;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: var(--tap);
		font-weight: 600;
		text-decoration: none;
	}

	.row::after {
		content: '›';
		color: var(--muted);
		margin-left: 0.5rem;
		font-size: 1.3rem;
	}

	.badge {
		margin-left: auto;
		font-size: 0.85rem;
		color: var(--muted);
	}

	.badge.warn {
		color: var(--danger);
	}

	.languages,
	.import {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	.import {
		align-items: center;
		margin-bottom: 0.6rem;
	}

	input[type='file'] {
		flex: 1 1 14rem;
		min-width: 0;
		font: inherit;
		font-size: 0.9rem;
	}

	progress {
		width: 100%;
		accent-color: var(--accent);
	}

	dl {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 0.25rem 1rem;
		margin: 0 0 0.8rem;
	}

	dd {
		margin: 0;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	.credits {
		display: flex;
		align-items: center;
		gap: 1rem;
	}
</style>

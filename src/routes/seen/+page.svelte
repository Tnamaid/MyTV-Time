<script lang="ts">
	import { page } from '$app/state';
	import { messages } from '#lib/i18n.ts';
	import { GENRES, MEDIA, type Medium } from '#lib/genres.ts';
	import Quiz from './Quiz.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const m = $derived(messages[page.data.lang]);
	const mediumName = (medium: Medium) =>
		({ movie: m.kinds.movies, series: m.kinds.series, anime: m.kinds.anime })[medium];
</script>

<svelte:head><title>{m.seen.title} · MyTV-Time</title></svelte:head>

{#if !data.configured}
	<h1 class="page-title">{m.seen.title}</h1>
	<p class="error-banner" role="alert">
		{m.search.notConfigured[0]}<code>TMDB_API_KEY</code>{m.search.notConfigured[1]}
	</p>
{:else if data.medium && data.genre}
	<header>
		<h1>{mediumName(data.medium)} · {m.seen.genres[data.genre]}</h1>
		<a class="btn" href="/seen?medium={data.medium}">{m.seen.stop}</a>
	</header>
	{#if form?.message}<p class="error-banner" role="alert">{form.message}</p>{/if}
	{#if data.batch}
		{#key data.batch}
			<Quiz medium={data.medium} genre={data.genre} batch={data.batch} />
		{/key}
	{:else}
		<p class="error-banner" role="alert">{data.error}</p>
	{/if}
{:else}
	<h1 class="page-title">{m.seen.title}</h1>
	<p class="intro">{m.seen.intro}</p>

	<h2>{m.seen.medium}</h2>
	<ul class="media">
		{#each MEDIA as medium (medium)}
			<li>
				<a
					class="btn"
					class:primary={data.medium === medium}
					aria-current={data.medium === medium ? 'true' : undefined}
					href="/seen?medium={medium}"
					data-sveltekit-noscroll
				>{mediumName(medium)}</a>
			</li>
		{/each}
	</ul>

	{#if data.medium}
		<h2>{m.seen.genre}</h2>
		<ul class="genres">
			{#each GENRES[data.medium] as genre (genre)}
				<li>
					<!-- No preloading on hover: every genre page asks TMDB. -->
					<a class="btn" href="/seen?medium={data.medium}&genre={genre}" data-sveltekit-preload-data="off">
						{m.seen.genres[genre]}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
{/if}

<style>
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		margin-bottom: 0.75rem;
	}

	header h1 {
		font-size: 1.2rem;
		min-width: 0;
	}

	.intro {
		color: var(--muted);
		margin: 0;
	}

	h2 {
		font-size: 0.85rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted);
		margin: 1.25rem 0 0.5rem;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}

	.media {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.genres {
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
	}

	li .btn {
		width: 100%;
		height: 100%;
		white-space: normal;
		text-align: center;
		line-height: 1.15;
	}
</style>

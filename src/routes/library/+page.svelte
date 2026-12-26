<script lang="ts">
	import { page } from '$app/state';
	import { messages } from '#lib/i18n.ts';
	import PosterCard from '#lib/components/PosterCard.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const m = $derived(messages[page.data.lang]);

	const f = $derived(data.filter);
	const filtered = $derived(Object.entries(f).some(([k, v]) => k !== 'sort' && v !== ''));

	/** Selects apply at once (the button is there for no-JS and for the text box). */
	const submit = (e: Event) => (e.currentTarget as HTMLSelectElement).form?.requestSubmit();

	const kindLabel = (i: (typeof data.items)[number]) =>
		m.kind[i.kind === 'movie' ? 'movie' : i.isAnime ? 'anime' : 'series'];
</script>

<svelte:head><title>{m.nav.library} · MyTV-Time</title></svelte:head>

<h1 class="page-title">{m.nav.library}</h1>

<!-- GET form: every filter lands in the URL, so a filtered view can be bookmarked. -->
<form method="GET" class="filters" data-sveltekit-keepfocus data-sveltekit-noscroll data-sveltekit-replacestate>
	<label class="q">
		<span class="visually-hidden">{m.library.search}</span>
		<input type="search" name="q" value={f.q} placeholder={m.library.search} autocomplete="off" />
	</label>
	<label>
		<span>{m.library.kind}</span>
		<select name="kind" value={f.kind} onchange={submit}>
			<option value="">{m.library.all}</option>
			<option value="movie">{m.kinds.movies}</option>
			<option value="series">{m.kinds.series}</option>
			<option value="anime">{m.kinds.anime}</option>
		</select>
	</label>
	<label>
		<span>{m.library.stars}</span>
		<select name="stars" value={f.stars} onchange={submit}>
			<option value="">{m.library.any}</option>
			{#each [5, 4, 3, 2, 1] as n (n)}<option value={String(n)}>{'★'.repeat(n)}</option>{/each}
		</select>
	</label>
	<label>
		<span>{m.library.followed}</span>
		<select name="followed" value={f.followed} onchange={submit}>
			<option value="">{m.library.any}</option>
			<option value="1">{m.yes}</option>
			<option value="0">{m.no}</option>
		</select>
	</label>
	<label>
		<span>{m.library.archived}</span>
		<select name="archived" value={f.archived} onchange={submit}>
			<option value="">{m.library.any}</option>
			<option value="1">{m.yes}</option>
			<option value="0">{m.no}</option>
		</select>
	</label>
	<label>
		<span>{m.library.sort}</span>
		<select name="sort" value={f.sort} onchange={submit}>
			<option value="name">{m.library.name}</option>
			<option value="lastWatched">{m.library.lastWatched}</option>
			<option value="stars">{m.library.stars}</option>
		</select>
	</label>
	<div class="buttons">
		<button class="btn primary">{m.library.apply}</button>
		{#if filtered}<a class="btn" href="/library">{m.library.clear}</a>{/if}
	</div>
</form>

<p class="count">{m.library.count(data.items.length)}</p>

{#if data.items.length === 0}
	<p class="empty">
		{#if filtered}{m.library.noMatch}{:else}{m.library.empty[0]}<a href="/search">{m.nav.search}</a>{m.library.empty[1]}{/if}
	</p>
{:else}
	<ul>
		{#each data.items as item (item.titleId)}
			<li>
				<PosterCard href="/title/{item.titleId}" posterUrl={item.posterUrl} name={item.name}>
					<p class="meta">{[kindLabel(item), item.year].filter(Boolean).join(' · ')}</p>
					<p class="meta">
						{#if item.stars}
							<span class="stars" aria-hidden="true">{'★'.repeat(item.stars)}</span>
							<span class="visually-hidden">{m.library.starsRead(item.stars)}</span>
						{/if}
						<span>{item.stars ? '· ' : ''}{m.library.watches(item.watchCount)}</span>
					</p>
				</PosterCard>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.filters {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem 0.75rem;
		margin-bottom: 0.75rem;
	}

	.q {
		grid-column: 1 / -1;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		font-size: 0.8rem;
		color: var(--muted);
		font-weight: 600;
	}

	input,
	select {
		font: inherit;
		font-size: 1rem;
		font-weight: 400;
		color: var(--text);
		background: var(--surface);
		border: 1px solid var(--border);
		border-radius: 10px;
		min-height: var(--tap);
		padding: 0 0.7rem;
		width: 100%;
	}

	.buttons {
		display: flex;
		gap: 0.5rem;
		align-items: end;
	}

	.count {
		color: var(--muted);
		font-size: 0.9rem;
		margin: 0 0 0.5rem;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.6rem;
	}

	.meta {
		margin: 0;
		color: var(--muted);
		font-size: 0.9rem;
	}

	.stars {
		color: var(--accent);
		letter-spacing: 1px;
	}

	@media (min-width: 768px) {
		.filters {
			grid-template-columns: 2fr repeat(5, 1fr) auto;
			align-items: end;
		}

		.q {
			grid-column: auto;
		}
	}

	@media (min-width: 1024px) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>

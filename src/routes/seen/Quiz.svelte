<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import type { Medium } from '#lib/genres.ts';
	import { messages } from '#lib/i18n.ts';
	import Poster from '#lib/components/Poster.svelte';
	import type { SeenBatch, SeenTitle } from '#lib/server/seen/service.ts';

	let { medium, genre, batch }: { medium: Medium; genre: number; batch: SeenBatch } = $props();
	const m = $derived(messages[page.data.lang]);

	/** Ask for more titles when this few are left, so the next one is always ready. */
	const REFILL_AT = 8;
	/** Buttons ignore taps this long after a new title shows: a double tap must not answer it too. */
	const DOUBLE_TAP_MS = 300;

	type Answered = { item: SeenTitle; answer: 'seen' | 'not_seen'; saved: boolean };

	// The parent re-creates this component for every new batch, so the first value is the right one.
	let queue = $state(untrack(() => batch.titles));
	let nextPage = $state(untrack(() => batch.nextPage));
	/** Every title listed so far: TMDB pages can shift and repeat one. */
	const listed = new Set(untrack(() => batch.titles.map((t) => t.tmdbId)));
	let history = $state<Answered[]>([]);
	let locked = $state(false);
	let loading = $state(false);
	let loadFailed = $state(false);
	let error = $state<string | null>(null);

	const current = $derived(queue[0]);
	const last = $derived(history.at(-1));
	const tally = $derived({
		seen: history.filter((h) => h.answer === 'seen').length,
		notSeen: history.filter((h) => h.answer === 'not_seen').length
	});
	const params = $derived(new URLSearchParams({ medium, genre: String(genre) }));

	async function refill() {
		if (loading) return;
		loading = true;
		loadFailed = false;
		try {
			while (nextPage !== null && queue.length <= REFILL_AT) {
				const res = await fetch(`/seen/next?${params}&page=${nextPage}`);
				if (!res.ok) throw new Error(`status ${res.status}`);
				const more = (await res.json()) as SeenBatch;
				const fresh = more.titles.filter((t) => !listed.has(t.tmdbId));
				for (const t of fresh) listed.add(t.tmdbId);
				queue.push(...fresh);
				nextPage = more.nextPage;
			}
		} catch (e) {
			console.error('loading more titles failed', e);
			loadFailed = true;
		}
		loading = false;
	}

	onMount(() => void refill());

	/** Shows the next title at once and saves in the background: a long series takes a few seconds. */
	const answer: SubmitFunction = ({ formData }) => {
		const given = formData.get('answer');
		error = null;
		locked = true;
		if (given === 'partly') {
			return async ({ result, update }) => {
				if (result.type === 'redirect') return update();
				locked = false;
				error = m.seen.notSaved(current.name, reason(result));
			};
		}
		const item = queue.shift()!;
		history.push({ item, answer: given as Answered['answer'], saved: false });
		setTimeout(() => (locked = false), DOUBLE_TAP_MS);
		void refill();
		return async ({ result }) => {
			const i = history.findIndex((h) => h.item.tmdbId === item.tmdbId);
			if (result.type === 'success') {
				history[i].saved = true;
				return;
			}
			history.splice(i, 1);
			queue.unshift(item);
			error = m.seen.notSaved(item.name, reason(result));
		};
	};

	const undo: SubmitFunction = () => {
		const { item } = last!;
		error = null;
		locked = true;
		return async ({ result }) => {
			locked = false;
			if (result.type === 'success') {
				history.pop();
				queue.unshift(item);
			} else error = m.seen.notSaved(item.name, reason(result));
		};
	};

	function reason(result: { type: string; data?: Record<string, unknown> }): string {
		return typeof result.data?.message === 'string' ? result.data.message : m.seen.noConnection;
	}
</script>

<svelte:head>
	{#each queue.slice(1, 4) as t (t.tmdbId)}
		{#if t.posterUrl}<link rel="preload" as="image" href={t.posterUrl} />{/if}
	{/each}
</svelte:head>

{#if error}<p class="error-banner" role="alert">{error}</p>{/if}

{#if current}
	<article>
		{#key current.tmdbId}
			<div class="cover"><Poster src={current.posterUrl} name={current.name} width={null} /></div>
		{/key}
		<div class="about" aria-live="polite">
			<h2>{current.name}</h2>
			<p class="meta">
				{[current.year, current.originalName !== current.name && current.originalName].filter(Boolean).join(' · ')}
			</p>
			<p class="overview">{current.overview}</p>
		</div>
		<form method="POST" action="?{params}&/answer" use:enhance={answer}>
			<input type="hidden" name="tmdbId" value={current.tmdbId} />
			<input type="hidden" name="kind" value={current.kind} />
			<button class="btn" name="answer" value="not_seen" disabled={locked}>{m.seen.notSeen}</button>
			{#if current.kind === 'series'}
				<button class="btn" name="answer" value="partly" disabled={locked}>{m.seen.partly}</button>
			{/if}
			<button class="btn primary" name="answer" value="seen" disabled={locked}>
				{current.kind === 'series' ? m.seen.seenAll : m.seen.seen}
			</button>
		</form>
	</article>
{:else if loadFailed}
	<p class="error-banner" role="alert">{m.seen.loadFailed}</p>
	<button class="btn" onclick={refill}>{m.seen.retry}</button>
{:else if nextPage !== null}
	<p class="empty" role="status">{m.seen.loading}</p>
{:else}
	<div class="empty" role="status">
		<p>{m.seen.done}</p>
		<a class="btn primary" href="/seen?medium={medium}">{m.seen.otherGenre}</a>
	</div>
{/if}

{#if last}
	<form class="last" method="POST" action="?{params}&/undo" use:enhance={undo}>
		<span>{m.seen.tally(tally.seen, tally.notSeen)}</span>
		<input type="hidden" name="tmdbId" value={last.item.tmdbId} />
		<input type="hidden" name="kind" value={last.item.kind} />
		<button class="btn" disabled={locked || !last.saved}>↶ {m.seen.undo}</button>
	</form>
{/if}

{#if current?.kind === 'series'}<p class="hint">{m.seen.seriesHint}</p>{/if}

<style>
	article,
	.last,
	.hint {
		max-width: 420px;
		margin-inline: auto;
	}

	.cover {
		width: min(52vw, 32vh, 230px);
		margin: 0 auto;
	}

	/* Fixed height, so the buttons stay under the thumb from one title to the next. */
	.about {
		height: 9.6rem;
		overflow: hidden;
		padding-top: 0.75rem;
		text-align: center;
	}

	h2,
	.meta,
	.overview {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	h2 {
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 1.2rem;
	}

	.meta {
		-webkit-line-clamp: 1;
		line-clamp: 1;
		margin: 0.15rem 0 0.35rem;
		color: var(--muted);
		font-size: 0.88rem;
	}

	.overview {
		-webkit-line-clamp: 3;
		line-clamp: 3;
		margin: 0;
		font-size: 0.88rem;
	}

	article form {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(0, 1fr);
		gap: 0.5rem;
		margin-top: 0.75rem;
	}

	article .btn {
		min-height: 52px;
		padding: 0 0.5rem;
	}

	.last {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 0.75rem;
		color: var(--muted);
		font-size: 0.88rem;
	}

	.hint {
		color: var(--muted);
		font-size: 0.8rem;
		text-align: center;
	}
</style>

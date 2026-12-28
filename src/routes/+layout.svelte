<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { messages } from '#lib/i18n.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	const m = $derived(messages[page.data.lang]);

	// SVG path data (24×24, stroked) for each tab icon.
	const tabs = $derived([
		{ href: '/', label: m.nav.upNext, icon: 'M8 5.5v13l10.5-6.5z' },
		{
			href: '/upcoming',
			label: m.nav.upcoming,
			icon: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M9 3v4M15 3v4'
		},
		{
			href: '/library',
			label: m.nav.library,
			icon: 'M4 4h5v16H4zM10.5 4h5v16h-5zM17 5l3.2-.8 3 15.5-3.2.8z'
		},
		{ href: '/watchlist', label: m.nav.watchlist, icon: 'M6 3.5h12v17l-6-4.5-6 4.5z' },
		{ href: '/seen', label: m.nav.seen, icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.3l2.8 2.8L16 9.6' },
		{ href: '/search', label: m.nav.search, icon: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5 20 20' },
		{
			href: '/settings',
			label: m.nav.settings,
			icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.07-.4.1-.8.1-1.2z'
		}
	]);

	/** Fix imports lives under Settings, so its pages light up that tab too. */
	const isActive = (href: string) =>
		href === '/'
			? page.url.pathname === '/'
			: page.url.pathname.startsWith(href) || (href === '/settings' && page.url.pathname.startsWith('/fix-imports'));
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="shell">
	<nav aria-label={m.nav.main}>
		<a class="brand" href="/">MyTV-Time</a>
		<ul>
			{#each tabs as tab (tab.href)}
				<li>
					<a href={tab.href} aria-current={isActive(tab.href) ? 'page' : undefined}>
						<span class="icon">
							<svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon} /></svg>
							{#if tab.href === '/settings' && data.openIssues > 0}
								<span class="badge" aria-hidden="true"></span>
							{/if}
						</span>
						<span>{tab.label}</span>
						{#if tab.href === '/settings' && data.openIssues > 0}
							<span class="visually-hidden">{m.nav.openIssues(data.openIssues)}</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	<main>
		{@render children()}
	</main>
</div>

<style>
	main {
		max-width: 960px;
		margin: 0 auto;
		padding: 1rem 1rem calc(var(--nav-h) + env(safe-area-inset-bottom) + 1.5rem);
	}

	nav {
		position: fixed;
		z-index: 10;
		inset: auto 0 0 0;
		background: color-mix(in srgb, var(--surface) 92%, transparent);
		backdrop-filter: blur(12px);
		border-top: 1px solid var(--border);
		padding-bottom: env(safe-area-inset-bottom);
	}

	.brand {
		display: none;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		margin: 0;
		padding: 0;
		list-style: none;
	}

	ul a {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		height: var(--nav-h);
		color: var(--muted);
		text-decoration: none;
		font-size: clamp(0.58rem, 2.75vw, 0.7rem);
		font-weight: 600;
		white-space: nowrap;
	}

	ul a[aria-current='page'] {
		color: var(--accent);
	}

	.icon {
		position: relative;
		display: grid;
	}

	.badge {
		position: absolute;
		top: -2px;
		right: -4px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--danger);
		box-shadow: 0 0 0 2px var(--surface);
	}

	svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linejoin: round;
		stroke-linecap: round;
	}

	@media (min-width: 768px) {
		nav {
			inset: 0 auto 0 0;
			width: var(--side-w);
			border-top: 0;
			border-right: 1px solid var(--border);
			padding: 1.25rem 0.75rem;
		}

		.brand {
			display: block;
			font-weight: 800;
			font-size: 1.15rem;
			text-decoration: none;
			padding: 0 0.75rem 1.25rem;
		}

		ul {
			grid-template-columns: 1fr;
			gap: 2px;
		}

		ul a {
			flex-direction: row;
			justify-content: flex-start;
			gap: 0.75rem;
			height: var(--tap);
			padding: 0 0.75rem;
			border-radius: 10px;
			font-size: 0.95rem;
		}

		ul a:hover {
			background: var(--surface-2);
		}

		ul a[aria-current='page'] {
			background: var(--surface-2);
		}

		main {
			margin-left: var(--side-w);
			padding: 1.5rem 2rem 3rem;
		}

		.shell {
			min-height: 100vh;
		}
	}

	@media (min-width: 1200px) {
		main {
			margin-left: max(var(--side-w), calc((100vw - 960px) / 2));
		}
	}
</style>

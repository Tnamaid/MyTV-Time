# MyTV-Time

**Ton carnet personnel de séries, d'animes et de films, installé chez toi.**

Tu coches ce que tu regardes, tu notes de 1 à 5 étoiles, et l'app te dit quel épisode lancer
ensuite. Elle tourne sur ton propre PC et s'ouvre sur ton téléphone comme une application.

<p>
  <img src="docs/screenshots/up-next.png" width="30%" alt="Écran À voir : le prochain épisode de chaque série suivie, avec un bouton pour le cocher">
  <img src="docs/screenshots/title.png" width="30%" alt="Fiche d'une série : note en étoiles et liste des épisodes à cocher">
  <img src="docs/screenshots/library.png" width="30%" alt="Écran Titres : tous les titres, avec des filtres par type et par note">
</p>

<sub>Captures faites avec des données de démonstration. Dans l'app, les vraies affiches remplacent les initiales.</sub>

> **In English:** a small self-hosted replacement for TV Time. Track series, anime and movies, rate
> them, and see what to watch next. One user per install, Docker, SQLite. The interface is available
> in English and French. Start with the [install guide](docs/install/INSTALL.md).

## Pourquoi ce projet ?

J'utilisais **TV Time**, une app qui gardait la liste de tout ce que j'avais regardé. Elle a fermé
en [juillet 2026](https://techcrunch.com/2026/07/02/popular-tv-tracking-app-tv-time-is-shutting-down-as-company-focuses-on-ai), et des années d'historique risquaient de disparaître avec elle.

MyTV-Time est ma réponse : la même idée, mais **chez moi**. Personne ne peut la fermer à ma place,
et mes données tiennent dans un seul fichier que je peux copier quand je veux.

## Ce que tu peux faire

| Écran | À quoi il sert |
| --- | --- |
| **À voir** | Voir le prochain épisode de chaque série que tu suis, et le cocher d'un geste |
| **À venir** | Voir les épisodes qui sortent dans les 30 prochains jours |
| **Titres** | Retrouver tout ce que tu as ajouté, filtré par type ou par note |
| **Ma liste** | Garder tes envies pour plus tard. Un titre en sort dès que tu commences à le regarder |
| **Déjà vu** | Retrouver ton historique sans export : choisis films, séries ou animés, puis un genre, et dis pour chaque titre si tu l'as vu |
| **Chercher** | Trouver une série ou un film et l'ajouter |
| **Réglages** | Passer du français à l'anglais, importer ton historique TV Time, télécharger tes données |

Tu as gardé ton export TV Time ? Tu peux
[importer ton historique](docs/install/INSTALLATION-FR.md#5-importer-ton-historique-tv-time) depuis les Réglages.
Tu ne l'as pas ? L'onglet **Déjà vu** te propose des titres genre par genre pour reconstruire ta liste.

## Comment ça marche ?

```mermaid
flowchart LR
    T["📱 Ton téléphone"] -- "Tailscale (connexion privée)" --> A
    subgraph PC["🖥️ Ton PC, qui reste allumé"]
        A["MyTV-Time (dans Docker)"] --> D[("Tes données : un seul fichier")]
    end
    A -- "titres, affiches, dates de sortie" --> M["🌐 TMDB"]
```

- **[Docker](https://www.docker.com/)** fait tourner l'app sans que tu aies à installer autre chose.
- **[TMDB](https://www.themoviedb.org/)** est la base de films et séries qui fournit les titres, les
  affiches et les dates. Il faut une clé, gratuite pour un usage personnel.
- **[Tailscale](https://tailscale.com/)** relie ton téléphone à ton PC en privé. L'app n'est pas
  exposée sur Internet.

**À savoir avant de commencer :**

- Une installation sert à **une seule personne** : il n'y a ni compte ni mot de passe. Chacun installe la sienne.
- L'app ne lit pas de vidéos et ne dit pas où les regarder. C'est un carnet de suivi.
- Le PC doit être allumé quand tu utilises l'app, et il n'y a pas de mode hors ligne.

## L'installer

**Suis le [guide d'installation en français](docs/install/INSTALLATION-FR.md).** Il part de zéro, sur
un PC Windows ou Linux : installer Docker, créer la clé TMDB, lancer l'app. Le téléphone vient
ensuite, et c'est facultatif.

Pour aller plus loin, trois guides détaillés en anglais :

| Ta situation | Guide |
| --- | --- |
| Je veux tous les détails, dont les sauvegardes automatiques | [Installation complète](docs/install/INSTALL.md) |
| J'ai un vieux PC à transformer en serveur, avec un bureau classique | [Ubuntu, de la clé USB au téléphone](docs/install/SETUP-UBUNTU.md) |
| Pareil, mais sans écran ni bureau | [Debian, en ligne de commande](docs/install/SETUP-DEBIAN.md) |

Déjà installée ? Va directement à : [mettre à jour](docs/install/INSTALLATION-FR.md#mettre-à-jour) ·
[sauvegarder](docs/install/INSTALLATION-FR.md#sauvegarder) ·
[restaurer](docs/install/INSTALL.md#restoring-a-backup) ·
[résoudre un problème](docs/install/INSTALLATION-FR.md#en-cas-de-problème)

## Pour les développeurs

L'app est écrite en TypeScript avec [SvelteKit](https://svelte.dev/docs/kit), et stocke tout dans
SQLite via [Drizzle](https://orm.drizzle.team/). Il faut Node.js 22.

```bash
npm ci
TMDB_API_KEY=ta_cle npm run dev   # lance l'app en local (syntaxe Linux et macOS)
npm test                          # tests unitaires
npm run test:e2e                  # tests dans un navigateur (Playwright)
npm run check                     # vérification des types
```

| Dossier | Contenu |
| --- | --- |
| `src/routes/` | Les écrans de l'app |
| `src/lib/server/` | La logique : base de données, TMDB, import TV Time, synchronisation |
| `drizzle/` | Les migrations de la base de données |
| `scripts/` | Les commandes d'import et de sauvegarde |
| `tests/` | Les tests et leurs données d'exemple (inventées) |
| `docs/install/` | Les guides d'installation |
| `docs/design/` | Les documents de conception d'origine, gardés pour mémoire |

## Crédits

Les données et les images viennent de [TMDB](https://www.themoviedb.org/). This product uses the TMDB
API but is not endorsed or certified by TMDB.

MyTV-Time est un projet personnel, sans lien avec TV Time.

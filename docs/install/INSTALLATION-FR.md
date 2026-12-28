# Installer MyTV-Time chez toi

MyTV-Time garde la liste des séries, animés et films que tu regardes : ce que tu as vu, tes notes, le
prochain épisode à voir et les dates de diffusion. L'app tourne sur ton PC, et tes données y restent.

**Il te faut :**

- un PC Windows 10/11 ou Linux, allumé quand tu utilises l'app ;
- un compte gratuit sur [TMDB](https://www.themoviedb.org/signup), le site qui fournit les titres, les images et les dates ;
- ton export TV Time (fichier `.zip`) si tu l'as gardé. Sinon, tu pars d'une liste vide.

Les commandes ci-dessous se tapent dans **PowerShell** (Windows) ou dans le **Terminal** (Linux).

## 1. Installer Docker et Git

Docker fait tourner l'app, Git la télécharge et la met à jour.

**Windows**

1. Installe [Docker Desktop](https://www.docker.com/products/docker-desktop/) avec les options proposées, puis redémarre le PC s'il le demande.
2. Ouvre Docker Desktop. Dans **Settings → General**, coche **Start Docker Desktop when you sign in to your computer**.
3. Installe [Git](https://git-scm.com/download/win) avec les options proposées, puis ouvre une nouvelle fenêtre PowerShell.

**Linux (Ubuntu, Debian)**

1. Installe Docker en suivant [la page officielle](https://docs.docker.com/engine/install/), méthode « apt repository ».
2. Lance ces commandes, puis ferme ta session et rouvre-la :

   ```bash
   sudo apt install git
   sudo usermod -aG docker $USER
   ```

Pour vérifier, `docker compose version` doit afficher un numéro de version.

## 2. Télécharger l'app

Place-toi dans un dossier qui n'est pas synchronisé par OneDrive ou Dropbox. Ton dossier personnel convient :

```bash
cd ~
git clone https://github.com/Tnamaid/MyTV-Time.git mytv-time
cd mytv-time
```

Toutes les commandes suivantes se lancent depuis ce dossier `mytv-time`.

## 3. Ajouter ta clé TMDB

1. Connecte-toi à TMDB et ouvre [Paramètres → API](https://www.themoviedb.org/settings/api). Demande une clé pour un usage personnel.
2. Copie la **clé d'API** : la courte, de 32 caractères, pas le long « jeton d'accès en lecture ».
3. Crée le fichier de réglages et ouvre-le :

   ```bash
   # Windows
   copy .env.example .env
   notepad .env

   # Linux
   cp .env.example .env
   nano .env
   ```

4. Colle ta clé juste après `TMDB_API_KEY=`, sans espace.
5. Si tu n'es pas à l'heure de Paris, change `TZ`, par exemple `TZ=Indian/Reunion` ou `TZ=America/Montreal`.
6. Enregistre et ferme.

## 4. Lancer l'app

```bash
docker compose up -d
```

La première fois, cela prend quelques minutes. Ouvre ensuite **<http://localhost:3000>** dans ton navigateur.

L'app redémarre toute seule avec Docker. Si la langue ne te convient pas, change-la dans **Réglages → Langue**.

## 5. Importer ton historique TV Time

1. Dans l'app, ouvre **Réglages → Import TV Time**.
2. Choisis ton fichier `.zip`. Si tu avais deux comptes TV Time, choisis les deux fichiers en même temps.
3. Clique sur **Importer**. Un gros historique prend plusieurs minutes, et tu peux utiliser l'app pendant ce temps.
4. À la fin, ouvre **Corriger les imports** s'il reste des titres que l'app n'a pas reconnus. Leurs visionnages sont gardés en attendant.

Tu peux relancer l'import sans risque de doublons.

> TV Time a fermé le 15 juillet 2026 et ne fournit plus d'export. Seul un fichier téléchargé avant cette date peut être importé.
> Sans ce fichier, ouvre l'onglet **Déjà vu** : l'app te propose des titres genre par genre et tu indiques ceux que tu as vus.

## 6. Utiliser l'app sur ton téléphone (facultatif)

[Tailscale](https://tailscale.com) relie ton téléphone à ton PC par un réseau privé et gratuit. L'app n'est jamais visible sur Internet.

1. Crée un compte Tailscale, puis installe Tailscale [sur le PC et sur le téléphone](https://tailscale.com/download) avec ce même compte.
2. Dans la [page DNS de Tailscale](https://login.tailscale.com/admin/dns), active **MagicDNS** et **HTTPS Certificates**.
3. Sur le PC, lance cette commande (sous Linux, ajoute `sudo` devant) :

   ```bash
   tailscale serve --bg 3000
   ```

   Elle affiche ton adresse, du type `https://mon-pc.tail1234.ts.net`.
4. Ouvre `.env`, enlève le `#` devant `ORIGIN` et mets ton adresse, sans `/` à la fin :

   ```ini
   ORIGIN=https://mon-pc.tail1234.ts.net
   ```

5. Applique le changement avec `docker compose up -d`.
6. Sur le téléphone, active Tailscale et ouvre ton adresse. Ajoute-la à l'écran d'accueil : **Partager → Sur l'écran d'accueil** sur iPhone, **⋮ → Ajouter à l'écran d'accueil** sur Android.

À partir de là, utilise cette adresse partout, y compris sur le PC. Avec `localhost`, les boutons ne marcheront plus.

## Sauvegarder

Cette commande crée une copie de tes données dans `data/backups` :

```bash
docker compose exec -T app npm run backup -- /data/backups/
```

Copie de temps en temps ce fichier sur un autre disque ou dans ton cloud.

## Mettre à jour

Fais une sauvegarde, puis :

```bash
git pull
docker compose up -d --build
```

Tes données sont conservées.

## En cas de problème

| Problème | Solution |
| --- | --- |
| Les boutons ne font rien, ou erreur 403 | L'adresse ouverte doit être exactement celle de `ORIGIN` dans `.env`, ou `http://localhost:3000` si tu n'as rien mis. |
| La recherche dit que TMDB n'est pas configuré | Vérifie la clé dans `.env`, puis lance `docker compose up -d`. |
| La page ne s'ouvre pas | Vérifie que Docker est démarré. `docker compose ps` doit afficher « Up ». |
| Le téléphone n'ouvre pas l'app | Le PC doit être allumé et Tailscale actif sur les deux appareils. |
| « port is already allocated » | Un autre programme utilise le port 3000. Dans `docker-compose.yml`, remplace `127.0.0.1:3000:3000` par `127.0.0.1:3001:3000`. Mets ensuite `ORIGIN=http://localhost:3001` dans `.env`, ou lance `tailscale serve --bg 3001` si tu utilises Tailscale. |
| Linux : « permission denied » ou « readonly database » | Dans `.env`, enlève le `#` devant `UID` et `GID` et mets les nombres donnés par `id -u` et `id -g`. Lance ensuite `sudo chown -R "$(id -u):$(id -g)" data`, puis `docker compose up -d`. |

Pour voir ce que fait l'app : `docker compose logs -f app` (Ctrl+C pour quitter).

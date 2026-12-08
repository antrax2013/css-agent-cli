# CSS Agent CLI

CLI autonome qui compare les sélecteurs des fichiers SCSS au DOM des pages HTML pré-rendues. Elle produit un rapport JSON des sélecteurs pour lesquels aucun usage n’a été observé et qui restent à examiner. Elle ne modifie aucun fichier du projet analysé.

[![Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=antrax2013_css-agent-cli&metric=alert_status)](https://sonarcloud.io/dashboard?id=antrax2013_css-agent-cli) [![Couverture](https://sonarcloud.io/api/project_badges/measure?project=antrax2013_css-agent-cli&metric=coverage)](https://sonarcloud.io/dashboard?id=antrax2013_css-agent-cli)

## Installation

Prérequis : Node.js 24 et npm. Exécuter les commandes depuis la racine du dépôt de la CLI, à côté de son `package.json` :

```bash
npm ci
```

Si `package-lock.json` n’existe pas encore, lancer `npm install` pour le générer, puis le versionner avec `package.json`.

## Analyser un projet

Générer d’abord les pages HTML pré-rendues avec les outils du projet cible. La CLI ne lance pas le build. Depuis le dépôt de la CLI :

```powershell
node --run css-agent:analyze -- --project-directory "C:\Workspace\React\site Cyril\cyril-website"
```

`--project-directory` attend **la racine du projet cible**, pas le dossier de build. Par défaut, la CLI cherche les sources dans `<projet>/src/scss` et les pages dans `<projet>/build`.

Si le projet utilise une autre arborescence, les deux dossiers peuvent être fournis directement :

```bash
node --run css-agent:analyze -- --scss-directory "../mon-site/styles" --html-directory "../mon-site/dist"
```

Les options explicites priment sur les chemins déduits de `--project-directory`. Par exemple, on peut passer `--project-directory` et seulement `--html-directory` pour conserver le dossier SCSS par défaut et lire le HTML ailleurs. Les chemins relatifs sont résolus depuis le répertoire courant.

## Lire le rapport

Sur succès, la CLI écrit un objet JSON sur la sortie standard (`stdout`). Exemple :

```json
{
	"reviewableUnreferencedSelectors": [
		{
			"selector": ".unused",
			"source": {
				"file": "styles.scss",
				"line": 4
			},
			"usage": "unreferenced",
			"protection": "reviewable",
			"protectionReasons": [],
			"evidence": []
		}
	]
}
```

`source.file` est relatif au dossier SCSS. Une liste vide signifie qu’aucun candidat n’a été remonté ; elle ne garantit pas que toutes les pages du site ont été analysées.

## Périmètre et limites

- Les fichiers `.scss` sont recherchés récursivement. Seuls les fichiers `.html` directement présents dans le dossier HTML sont chargés.
- L’analyse examine le DOM pré-rendu sans exécuter le JavaScript du site. Une classe ajoutée après hydratation, à la suite d’une interaction ou dans une page non analysée peut donc être signalée.
- `unreferenced` signifie « aucun usage observé dans les pages analysées », pas « sûr à supprimer ». Vérifier que le dossier HTML contient bien les pages attendues, pas seulement le point d’entrée de l’application.

## Développement

```bash
npm test
npm run typecheck
```

Les tests couvrent notamment les deux modes d’appel, les options obligatoires et la sortie JSON du processus CLI. Les fixtures sont dans `tests/workspace/`.

---

# Auteur

[![build](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/cyril-cophignon-b58b5a5b/)

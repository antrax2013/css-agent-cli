# CSS Agent CLI : guide de reprise du code

La CLI répond à une question : **quels sélecteurs déclarés dans le SCSS n’ont aucune preuve d’usage dans le HTML pré-rendu analysé et restent à examiner ?** Elle produit un rapport JSON. Elle ne lance pas le build du site, ne modifie aucun fichier et ne décide pas quoi supprimer.

Le README explique comment lancer l’outil. Ce guide explique ce qui se passe après le lancement, où intervenir et comment vérifier un changement. Les chemins de fichiers ci-dessous sont relatifs à la racine du dépôt autonome.

## 1. Rejouer un cas connu

Place-toi dans le dépôt de la CLI, pas dans celui du site. Après installation des dépendances (`npm ci` si le lockfile est présent), lance :

```powershell
node --run css-agent:analyze -- --scss-directory tests/workspace/unreferenced-css-selector-finder/scss --html-directory tests/workspace/unreferenced-css-selector-finder/html
```

Ce scénario tient dans deux fichiers de `tests/workspace/unreferenced-css-selector-finder/` :

| Entrée              | Ce qu’elle apporte                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------ |
| `scss/styles.scss`  | Deux sélecteurs : `.article p` à la ligne 1 et `.unused` à la ligne 4.                           |
| `html/article.html` | Un `<article class="article">` qui contient un `<p>`. Aucun élément ne porte la classe `unused`. |

Le rapport ne contient que `.unused` :

```json
{
	"reviewableUnreferencedSelectors": [
		{
			"selector": ".unused",
			"source": { "file": "styles.scss", "line": 4 },
			"usage": "unreferenced",
			"protection": "reviewable",
			"protectionReasons": [],
			"evidence": []
		}
	]
}
```

Pour comprendre le filtre, mets un point d’arrêt dans `findReviewableUnreferencedCssSelectors`, juste après `await analyzeCssUsage(...)`. Tu verras **les deux analyses** : `.article p` est `observed` avec une preuve `dom-match` pour `/article` ; `.unused` est `unreferenced`, sans preuve. Le filtre ne conserve que la seconde. Si tu ne regardes que le JSON, tu ne vois pas les preuves des sélecteurs écartés.

Sur un site réel, la commande équivalente est :

```powershell
node --run css-agent:analyze -- --project-directory "C:\Workspace\React\site Cyril\cyril-website"
```

La racine passée en argument sert à déduire `src/scss` et `build`. Une option explicite remplace le chemin déduit correspondant. Par exemple, `--project-directory <racine> --html-directory <autre-dossier>` garde le SCSS par défaut mais change la source HTML. Un chemin relatif, y compris une option explicite combinée avec `--project-directory`, part du répertoire courant de la commande.

## 2. Suivre une commande dans le code

| Étape                      | Fichier et point d’entrée                                                                          | Ce qui en sort                                                                                                                                                                                                                                         |
| -------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Lancer le processus     | `package.json` → `src/cli/index.ts`                                                                | Le script lance Node avec `tsx`. `index.ts` passe `process.argv.slice(2)` à `executeCssAgentCli` et écrit le résultat suivi d’un saut de ligne sur `stdout`.                                                                                           |
| 2. Résoudre les entrées    | `src/cli/css-agent-cli.ts` → `executeCssAgentCli`                                                  | `parseArgs` lit les options. Les arguments explicites priment sur les chemins par défaut ; si l’un des deux chemins reste indéfini, la fonction lève une erreur avant d’appeler le moteur. Cette fonction renvoie la chaîne JSON, elle ne l’écrit pas. |
| 3. Préparer les données    | `src/analysis/css-usage-analyzer.ts` → `analyzeCssUsage`                                           | Lance en parallèle l’extraction SCSS et le chargement HTML. Les pages sont chargées une fois par commande, puis réutilisées pour chaque sélecteur.                                                                                                     |
| 4. Comparer et classer     | `src/analysis/rendered-pages-selector-analyzer.ts` → `assessSelectorCandidateAgainstRenderedPages` | Collecte les preuves DOM sur les pages chargées, puis appelle `assessSelector`. Produit une analyse par candidat SCSS, avec sa provenance.                                                                                                             |
| 5. Sélectionner et exposer | `css-usage-analyzer.ts` → `findReviewableUnreferencedCssSelectors`, puis `css-agent-cli.ts`        | Applique `findReviewableUnreferencedSelectors`, enveloppe la liste dans `reviewableUnreferencedSelectors`, puis sérialise le résultat avec `JSON.stringify`.                                                                                           |

### Côté SCSS : repérer ce qui est déclaré

- `src/scss/scss-file-finder.ts` : `findScssFiles` trouve les `**/*.scss` avec `fast-glob`. Les chemins sont relatifs au dossier SCSS et triés.
- `src/scss/scss-directory-selector-extractor.ts` : `extractSelectorCandidatesFromScssDirectory` lit les fichiers en UTF-8 et rassemble leurs candidats. Il garde le chemin relatif comme provenance, plutôt que d’exposer le chemin absolu de la machine.
- `src/scss/scss-selector-extractor.ts` : `extractSelectorCandidatesFromScss` parse le SCSS avec `postcss-scss`, puis parcourt l’arbre. Une règle avec une déclaration directe ou un `@include` direct fournit un candidat. Une règle sans style direct peut servir de parent : `.article { p { color: red; } }` fournit `.article p`, pas `.article` tout seul. Le parcours descend dans `@media` sans évaluer sa condition et garde le contexte du parent. Les autres blocs `@...` ne sont pas parcourus par cette logique.
- `src/scss/scss-rule-selector-extractor.ts` : `extractDeclaredSelectorCandidates` découpe les groupes de sélecteurs avec `postcss-selector-parser`. Il ne coupe pas sur toutes les virgules : celles de `:not(...)` restent dans le sélecteur. Pour les règles multilignes, `ruleLine + selectorLine - 1` combine la ligne de la règle dans le fichier avec la ligne du sélecteur dans cette règle.

L’extracteur parcourt le **SCSS source**, il ne compile pas avec Sass. La composition de sélecteurs imbriqués est une concaténation parent–descendant ; ne suppose pas qu’elle reproduit toute la sémantique de Sass, notamment `&`, les interpolations ou les sélecteurs générés par un mixin. Pour ajouter un cas de syntaxe, commence par un test d’extraction, indépendamment du DOM.

### Côté HTML : produire une preuve, pas un verdict

- `src/rendered-pages/rendered-page-loader.ts` : `loadRenderedPagesFromDirectory` charge les `*.html` directement présents dans le dossier, **sans descendre dans les sous-dossiers**. Chaque fichier devient un `RenderedPage` via JSDOM, sans exécuter le JavaScript du site. `index.html` est identifié par `/`, `article.html` par `/article` ; ce sont des libellés déduits des fichiers, pas des routes vérifiées auprès du site.
- `src/rendered-pages/dom-match-evidence-finder.ts` : `findDomMatchEvidenceInPages` appelle `querySelector` pour chaque page. Une correspondance donne une preuve `{ type: 'dom-match', page }`, au plus une par page pour ce candidat. L’absence de correspondance donne `[]`. Par exemple, un `<p>` situé à côté d’un `<article class="article">` ne suffit pas pour observer `.article p`.

### Côté analyse : séparer usage et protection

Les types et les règles sont dans `src/analysis/selector-analysis.ts` :

| Notion              | Question à laquelle elle répond                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `SelectorCandidate` | Quel sélecteur a été extrait, et dans quel fichier / à quelle ligne ?                                             |
| `SelectorEvidence`  | Quel indice a été recueilli ? Une correspondance DOM, une compatibilité JSX, ou une classe de bibliothèque.       |
| `SelectorAnalysis`  | Que conclut-on à partir de ces preuves ? Elle garde le candidat, les preuves, le statut d’usage et la protection. |

`assessSelector` classe l’usage en `observed` s’il y a une preuve DOM, sinon `probable` s’il y a une preuve de compatibilité JSX, sinon `unreferenced`. Indépendamment, une preuve `library-class` donne `protected` et renseigne `protectionReasons` ; sans cette preuve, le sélecteur est `reviewable`. Un sélecteur peut donc être à la fois `unreferenced` et `protected`, auquel cas il n’apparaît pas dans le rapport.

**Le modèle sait recevoir des preuves JSX et bibliothèque, mais la CLI actuelle ne les recherche pas.** La chaîne exécutée fournit uniquement les preuves DOM. Le rapport est une liste de candidats à revoir, pas une liste de suppressions sûres.

## 3. Savoir où modifier et quel test lancer

| Je veux changer…                                                     | Je commence dans…                                 | Premier test à lire ou à compléter                                                                                                            |
| -------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Une option, un chemin par défaut, la priorité ou un message d’erreur | `src/cli/css-agent-cli.ts`                        | `tests/cli/css-agent-cli.test.ts`                                                                                                             |
| Le lancement, les arguments du processus ou la sortie standard       | `package.json`, `src/cli/index.ts`                | `tests/cli/css-agent-cli.e2e.test.ts`                                                                                                         |
| Les fichiers HTML pris en compte ou leur identifiant de page         | `src/rendered-pages/rendered-page-loader.ts`      | `tests/rendered-pages/rendered-page-loader.test.ts`                                                                                           |
| Ce qui constitue une correspondance dans une page                    | `src/rendered-pages/dom-match-evidence-finder.ts` | `tests/rendered-pages/dom-match-evidence-finder.test.ts`                                                                                      |
| Une règle SCSS imbriquée, un `@media` ou un mixin                    | `src/scss/scss-selector-extractor.ts`             | `tests/scss/scss-selector-extractor.test.ts` ; les régressions propres au site sont dans `scss-selector-extractor.site-cases.test.ts` à côté. |
| Le découpage d’un groupe ou son numéro de ligne                      | `src/scss/scss-rule-selector-extractor.ts`        | `tests/scss/scss-rule-selector-extractor.test.ts`                                                                                             |
| Les statuts d’usage, de protection ou le filtre du rapport           | `src/analysis/selector-analysis.ts`               | `tests/analysis/selector-analysis.test.ts`                                                                                                    |
| L’enchaînement réel entre dossiers SCSS, HTML et analyse             | `src/analysis/css-usage-analyzer.ts`              | `tests/analysis/css-usage-analyzer.test.ts`                                                                                                   |

Pour un changement de comportement : ajoute un cas qui échoue pour la bonne raison, corrige au niveau indiqué, puis lance toute la suite. Les cas qui vérifient la résolution du HTML doivent inclure **un sélecteur présent et un absent** : avec seulement un sélecteur absent, le test pourrait passer même si aucune page n’a été chargée.

```powershell
npm test -- tests/cli/css-agent-cli.test.ts
npm test
npm run typecheck
```

Le test de `executeCssAgentCli` appelle la fonction directement ; l’E2E lance le script du paquet dans un autre processus et lit son `stdout`. Un E2E rouge avec le test de fonction vert invite à vérifier le lancement ou la sortie du processus avant de retoucher le moteur. Les tests qui utilisent un `document` global ont besoin de `// @vitest-environment jsdom` ; le chargeur de pages crée lui-même son document.

## 4. Diagnostiquer un résultat surprenant

| Symptôme                                                    | Premier contrôle                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le rapport est vide alors qu’un sélecteur devrait ressortir | Inspecte d’abord `candidates` dans `analyzeCssUsage`. Vérifie le répertoire SCSS résolu et que la règle fournit un candidat. Une liste vide peut aussi signifier que tous les candidats ont été écartés par le filtre.                                                                  |
| Presque tout ressort `unreferenced`                         | Inspecte `renderedPages` et ses identifiants. Vérifie que le dossier `build` contient de vraies pages pré-rendues au niveau scanné, et pas seulement un `index.html` avec un conteneur vide. La validation des options vérifie qu’un chemin a été fourni, pas que le build est complet. |
| Un sélecteur visiblement utilisé dans le navigateur ressort | Ouvre le fichier HTML réellement lu. La classe peut être ajoutée après hydratation, lors d’une interaction, ou se trouver dans une page non chargée. Les états interactifs ne sont pas reproduits. Compare le sélecteur complet, y compris ses parents.                                 |
| L’analyse échoue au niveau de `querySelector`               | Examine la valeur de `candidate.selector`. Un sélecteur non valide ou non pris en charge par le moteur DOM peut lever une exception ; la recherche ne la convertit pas en absence de preuve.                                                                                            |
| `ERR_MODULE_NOT_FOUND` avant l’analyse                      | Vérifie que tu es à la racine de la CLI, que le script du `package.json` pointe sur `src/cli/index.ts`, et que les dépendances sont installées dans ce dépôt. Ne fais pas pointer le test vers un fichier interne de `node_modules`.                                                    |

Repère de version : le dépôt autonome de référence utilise le script `css-agent:analyze` et son checkpoint est de 39 tests verts, confirmé sur ta machine. Si tu travailles sur une ancienne copie qui expose `analyze` et ne reconnaît pas `--project-directory`, ce n’est pas le même état du code. La validation sur le build réel du site est distincte de celle sur les fixtures.

## Workflow de la CLI

```mermaid
flowchart TD
    A["Point d’entrée : index.ts"]
    B["executeCssAgentCli : résoudre les dossiers SCSS et HTML"]
    C["analyzeCssUsage : lancer les deux lectures en parallèle"]
    D["Extraire les sélecteurs SCSS avec leur fichier et leur ligne"]
    E["Charger les pages HTML pré-rendues en documents DOM"]
    F["Comparer chaque sélecteur au DOM et collecter les preuves"]
    G["assessSelector : déterminer l’usage et la protection"]
    H["Garder les sélecteurs unreferenced et reviewable"]
    I["Sérialiser le rapport en JSON"]
    J["index.ts : écrire le JSON sur stdout"]

    A --> B --> C
    C --> D
    C --> E
    D -->|Candidats| F
    E -->|Pages chargées| F
    F --> G --> H --> I --> J
```

La CLI produit un rapport même si aucun sélecteur n’est retenu : la liste
`reviewableUnreferencedSelectors` est alors vide.

Un sélecteur dans le rapport est **à examiner** : aucune preuve d’usage n’a été
trouvée dans les pages analysées, ce qui ne suffit pas pour décider de le supprimer.

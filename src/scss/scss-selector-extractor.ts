import { parse } from 'postcss-scss';
import type { AtRule, ChildNode, Root, Rule } from 'postcss';

import { extractDeclaredSelectorCandidates } from './scss-rule-selector-extractor';
import { SelectorCandidate } from '../analysis/selector-analysis';

/**
 * Combine chaque sélecteur déclaré avec chacun des sélecteurs parents.
 * Par exemple, `.card, .panel` contenant `.title` produit `.card .title`
 * et `.panel .title`. Chaque candidat conserve l’emplacement de la
 * déclaration imbriquée pour qu’elle reste repérable dans le rapport.
 *
 * La combinaison ajoute un espace entre le parent et le sélecteur déclaré.
 * La référence SCSS `&` reste telle quelle.
 */
function buildFullSelectorCandidates(
	declaredCandidates: readonly SelectorCandidate[],
	parentSelectors: readonly string[],
): SelectorCandidate[] {
	const hasNoParentSelectors: boolean = parentSelectors.length === 0;

	if (hasNoParentSelectors) {
		return [...declaredCandidates];
	}

	return declaredCandidates.flatMap(
		(candidate: SelectorCandidate): SelectorCandidate[] =>
			parentSelectors.map(
				(parentSelector: string): SelectorCandidate => ({
					...candidate,
					selector: `${parentSelector} ${candidate.selector}`,
				}),
			),
	);
}

/**
 * Parcourt le contenu des blocs `@media` en conservant les sélecteurs
 * parents. Les candidats sont extraits quelle que soit la condition
 * du `@media`. Le contenu des autres directives est ignoré.
 */
function extractCandidatesFromAtRule(
	atRule: AtRule,
	scssFile: string,
	parentSelectors: readonly string[],
): SelectorCandidate[] {
	const isNotMediaQuery: boolean = atRule.name !== 'media';

	if (isNotMediaQuery) {
		return [];
	}

	return extractCandidatesFromNodes(
		atRule.nodes ?? [],
		scssFile,
		parentSelectors,
	);
}

/**
 * Parcourt les règles SCSS et reconstitue leurs sélecteurs à partir
 * de l’imbrication. Une règle devient candidate si elle contient
 * directement une déclaration CSS ou un `@include`.
 *
 * Une règle qui sert uniquement à imbriquer d’autres règles fournit
 * le contexte de ses descendants. Par exemple, `.card` contenant
 * uniquement `.title { color: red }` produit le candidat `.card .title`.
 */
function extractCandidatesFromNodes(
	nodes: readonly ChildNode[],
	scssFile: string,
	parentSelectors: readonly string[],
): SelectorCandidate[] {
	return nodes.flatMap((node: ChildNode): SelectorCandidate[] => {
		if (node.type === 'rule') {
			const declaredCandidates: SelectorCandidate[] =
				extractDeclaredSelectorCandidates(node, scssFile);

			const fullCandidates: SelectorCandidate[] = buildFullSelectorCandidates(
				declaredCandidates,
				parentSelectors,
			);

			const currentSelectors: string[] = fullCandidates.map(
				(candidate: SelectorCandidate): string => candidate.selector,
			);

			const nestedCandidates: SelectorCandidate[] = extractCandidatesFromNodes(
				node.nodes,
				scssFile,
				currentSelectors,
			);

			const hasNoDirectStyleContent: boolean = !hasDirectStyleContent(node);
			const extractedCurrentCandidates: SelectorCandidate[] =
				hasNoDirectStyleContent ? [] : fullCandidates;

			return [...extractedCurrentCandidates, ...nestedCandidates];
		}

		if (node.type === 'atrule') {
			return extractCandidatesFromAtRule(node, scssFile, parentSelectors);
		}

		return [];
	});
}

/**
 * Reconnaît les deux formes de contenu qui rendent un sélecteur
 * candidat à l’analyse d’usage lorsqu’elles sont présentes directement
 * dans sa règle : une déclaration CSS ou un appel de mixin via `@include`.
 */
function isDeclarationOrMixinInclusion(node: ChildNode): boolean {
	const isDeclaration: boolean = node.type === 'decl';

	const isMixinInclusion: boolean =
		node.type === 'atrule' && node.name === 'include';

	return isDeclaration || isMixinInclusion;
}

/**
 * Vérifie si la règle porte elle-même du style. Les déclarations
 * présentes dans ses règles imbriquées sont évaluées avec les
 * sélecteurs de ces règles.
 */
function hasDirectStyleContent(rule: Rule): boolean {
	return rule.nodes.some(isDeclarationOrMixinInclusion);
}

/**
 * Extrait d’un fichier SCSS les sélecteurs à soumettre à l’analyse d’usage.
 * Le parcours part de la racine du fichier, sans sélecteur parent.
 *
 * @param scssContent Contenu source du fichier SCSS à analyser.
 * @param scssFile Chemin du fichier associé aux emplacements des sélecteurs.
 */
export function extractSelectorCandidatesFromScss(
	scssContent: string,
	scssFile: string,
): SelectorCandidate[] {
	const root: Root = parse(scssContent, {
		from: scssFile,
	});

	return extractCandidatesFromNodes(root.nodes, scssFile, []);
}

import type { Rule } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import type { Root, Selector } from 'postcss-selector-parser';
import type { SelectorCandidate } from '../analysis/selector-analysis';

/**
 * Extrait un candidat par sélecteur déclaré dans une règle SCSS.
 * Dans une liste séparée par des virgules, chaque sélecteur conserve
 * la ligne où il commence dans le fichier, même si la liste s’étend
 * sur plusieurs lignes.
 *
 * Les sélecteurs sont extraits tels qu’ils sont déclarés dans la règle.
 * À ce stade, `&:hover` conserve le `&` du sélecteur parent.
 *
 * @param rule Règle SCSS analysée par PostCSS.
 * @param scssFile Chemin du fichier SCSS à faire figurer dans le rapport.
 * @throws Si la ligne de la règle ou celle d’un sélecteur est introuvable.
 */
export function extractDeclaredSelectorCandidates(
	rule: Rule,
	scssFile: string,
): SelectorCandidate[] {
	const selectorRoot: Root = selectorParser().astSync(rule.selector);
	const ruleLine: number = rule.source?.start?.line ?? -1;

	const hasNoRuleLine: boolean = ruleLine === -1;

	if (hasNoRuleLine) {
		throw new Error('Missing SCSS rule source line');
	}

	return selectorRoot.nodes.map((selector: Selector): SelectorCandidate => {
		const selectorLine: number = selector.first?.source?.start?.line ?? -1;

		const hasNoSelectorLine: boolean = selectorLine === -1;

		if (hasNoSelectorLine) {
			throw new Error('Missing selector source line');
		}

		const lineNumber: number = ruleLine + selectorLine - 1;
		return {
			selector: selector.toString().trim(),
			source: {
				file: scssFile,
				line: lineNumber,
			},
		};
	});
}

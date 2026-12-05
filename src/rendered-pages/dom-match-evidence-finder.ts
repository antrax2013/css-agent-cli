import type { DomMatchEvidence } from '../analysis/selector-analysis';

export interface RenderedPage {
	page: string;
	document: Document;
}

/**
 * Recherche le sélecteur dans le DOM d’une page rendue. Dès qu’un élément
 * correspond, la page fournit une preuve d’usage observé. Une même page
 * fournit au plus une preuve, quel que soit le nombre d’éléments correspondants.
 *
 * @param selector Sélecteur CSS complet à rechercher.
 * @param page Identifiant de la page à faire figurer dans la preuve.
 * @param renderedPage Document HTML dans lequel effectuer la recherche.
 * @returns Une preuve si le sélecteur correspond à un élément, sinon une liste vide.
 */
export function findDomMatchEvidence(
	selector: string,
	page: string,
	renderedPage: Document,
): DomMatchEvidence[] {
	const matchingElement: Element | null = renderedPage.querySelector(selector);

	const hasNoMatchingElement: boolean = matchingElement === null;

	if (hasNoMatchingElement) {
		return [];
	}

	return [
		{
			type: 'dom-match',
			page,
		},
	];
}

/**
 * Recherche le même sélecteur dans toutes les pages fournies et rassemble
 * les preuves d’usage. Le résultat permet de retrouver chaque page sur
 * laquelle une correspondance a été observée.
 *
 * @param selector Sélecteur CSS complet à rechercher.
 * @param renderedPages Pages rendues à examiner.
 * @returns Les preuves d’usage recueillies, dans l’ordre des pages fournies.
 */
export function findDomMatchEvidenceInPages(
	selector: string,
	renderedPages: readonly RenderedPage[],
): DomMatchEvidence[] {
	return renderedPages.flatMap(
		(renderedPage: RenderedPage): DomMatchEvidence[] =>
			findDomMatchEvidence(selector, renderedPage.page, renderedPage.document),
	);
}

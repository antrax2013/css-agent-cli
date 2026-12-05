import {
	findDomMatchEvidenceInPages,
	RenderedPage,
} from '../rendered-pages/dom-match-evidence-finder';
import {
	assessSelector,
	DomMatchEvidence,
	type SelectorAnalysis,
	type SelectorCandidate,
} from './selector-analysis';

/**
 * Recherche dans les pages rendues les éléments du DOM qui correspondent
 * au sélecteur. Ces correspondances servent de preuves d’usage observé.
 * Le statut du sélecteur est déterminé par les règles de `assessSelector`,
 * même lorsqu’aucune correspondance n’a été trouvée dans les pages fournies.
 *
 * @param candidate Sélecteur à évaluer, avec son emplacement dans les sources SCSS.
 * @param renderedPages Pages rendues dans lesquelles rechercher des correspondances.
 * @returns Analyse du sélecteur avec son statut d’usage et les preuves recueillies.
 */
export function assessSelectorCandidateAgainstRenderedPages(
	candidate: SelectorCandidate,
	renderedPages: readonly RenderedPage[],
): SelectorAnalysis {
	const evidence: DomMatchEvidence[] = findDomMatchEvidenceInPages(
		candidate.selector,
		renderedPages,
	);

	return assessSelector(candidate, evidence);
}

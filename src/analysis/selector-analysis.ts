export type SelectorUsage = 'observed' | 'probable' | 'unreferenced';

export type SelectorProtection = 'protected' | 'reviewable';

export interface SelectorSource {
	file: string;
	line: number;
}

export interface SelectorCandidate {
	selector: string;
	source: SelectorSource;
}

export interface JsxStructureCompatibleEvidence {
	type: 'jsx-structure-compatible';
	matchedClassName: string;
	classNameLocation: SelectorSource;
}

/**
 * Identifie les éléments indiquant qu’une structure JSX est compatible
 * avec le sélecteur. Ils peuvent justifier le statut `probable`.
 */
function isJsxStructureCompatibleEvidence(
	item: SelectorEvidence,
): item is JsxStructureCompatibleEvidence {
	return item.type === 'jsx-structure-compatible';
}

export interface DomMatchEvidence {
	type: 'dom-match';
	page: string;
}

/**
 * Identifie les correspondances entre le sélecteur et un élément du DOM
 * d’une page rendue. Elles justifient le statut `observed`.
 */
function isDomMatchEvidence(item: SelectorEvidence): item is DomMatchEvidence {
	return item.type === 'dom-match';
}

export interface LibraryClassEvidence {
	type: 'library-class';
	library: string;
}

/**
 * Identifie les éléments qui rattachent une classe du sélecteur à une
 * bibliothèque et justifient sa protection lors de la revue.
 */
function isLibraryClassEvidence(
	item: SelectorEvidence,
): item is LibraryClassEvidence {
	return item.type === 'library-class';
}

export type SelectorEvidence =
	| JsxStructureCompatibleEvidence
	| DomMatchEvidence
	| LibraryClassEvidence;

export interface SelectorAnalysis extends SelectorCandidate {
	usage: SelectorUsage;
	protection: SelectorProtection;
	protectionReasons: string[];
	evidence: SelectorEvidence[];
}

/**
 * Détermine le statut d’usage du sélecteur et sa protection à partir des
 * éléments recueillis. Une classe reconnue comme appartenant à une bibliothèque
 * protège le sélecteur quel que soit son statut d’usage.
 *
 * Conserve les éléments recueillis et indique les bibliothèques à l’origine
 * de la protection pour expliquer le résultat dans le rapport.
 */
export function assessSelector(
	candidate: SelectorCandidate,
	evidence: SelectorEvidence[],
): SelectorAnalysis {
	const libraryEvidence = evidence.filter(isLibraryClassEvidence);

	return {
		...candidate,
		usage: getUsage(evidence),
		protection: libraryEvidence.length > 0 ? 'protected' : 'reviewable',
		protectionReasons: libraryEvidence.map(
			(item: LibraryClassEvidence) => `library-class:${item.library}`,
		),
		evidence,
	};
}

/**
 * Attribue le statut d’usage selon l’élément le plus probant.
 *
 * - `observed` si le sélecteur correspond à un élément du DOM d’une page rendue.
 * - `probable` si une structure JSX compatible a été repérée et qu’aucune
 *   correspondance dans le DOM n’a été observée.
 * - `unreferenced` si aucun de ces deux éléments n’a été recueilli.
 */
function getUsage(evidence: SelectorEvidence[]): SelectorUsage {
	if (evidence.some(isDomMatchEvidence)) {
		return 'observed';
	}

	if (evidence.some(isJsxStructureCompatibleEvidence)) {
		return 'probable';
	}

	return 'unreferenced';
}

/**
 * Retient pour la revue les sélecteurs classés `unreferenced` et `reviewable`.
 * Cette liste sert de point de départ pour examiner les suppressions possibles.
 */
export function findReviewableUnreferencedSelectors(
	analyses: readonly SelectorAnalysis[],
): SelectorAnalysis[] {
	return analyses.filter(
		(analysis: SelectorAnalysis): boolean =>
			analysis.usage === 'unreferenced' && analysis.protection === 'reviewable',
	);
}

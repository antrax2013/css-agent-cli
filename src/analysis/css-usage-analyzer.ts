import { assessSelectorCandidateAgainstRenderedPages } from './rendered-pages-selector-analyzer';
import { extractSelectorCandidatesFromScssDirectory } from '../scss/scss-directory-selector-extractor';
import {
	findReviewableUnreferencedSelectors,
	type SelectorAnalysis,
	type SelectorCandidate,
} from './selector-analysis';
import { RenderedPage } from '../rendered-pages/dom-match-evidence-finder';
import { loadRenderedPagesFromDirectory } from '../rendered-pages/rendered-page-loader';

/**
 * Évalue l’usage de chaque sélecteur extrait des fichiers SCSS en le
 * confrontant à l’ensemble des pages HTML générées. Renvoie une analyse
 * par sélecteur, fondée sur les pages fournies.
 *
 * @param scssDirectory Répertoire des sources SCSS à analyser.
 * @param htmlDirectory Répertoire des pages HTML générées à examiner.
 */
export async function analyzeCssUsage(
	scssDirectory: string,
	htmlDirectory: string,
): Promise<SelectorAnalysis[]> {
	const [candidates, renderedPages]: [SelectorCandidate[], RenderedPage[]] =
		await Promise.all([
			extractSelectorCandidatesFromScssDirectory(scssDirectory),
			loadRenderedPagesFromDirectory(htmlDirectory),
		]);

	return candidates.map(
		(candidate: SelectorCandidate): SelectorAnalysis =>
			assessSelectorCandidateAgainstRenderedPages(candidate, renderedPages),
	);
}

/**
 * Retient parmi les résultats de l’analyse les sélecteurs classés comme
 * non référencés qui peuvent être proposés à la revue. Cette liste sert
 * à décider quels sélecteurs peuvent être supprimés.
 *
 * @param scssDirectory Répertoire des sources SCSS à analyser.
 * @param htmlDirectory Répertoire des pages HTML générées à examiner.
 */
export async function findReviewableUnreferencedCssSelectors(
	scssDirectory: string,
	htmlDirectory: string,
): Promise<SelectorAnalysis[]> {
	const analyses: SelectorAnalysis[] = await analyzeCssUsage(
		scssDirectory,
		htmlDirectory,
	);

	return findReviewableUnreferencedSelectors(analyses);
}

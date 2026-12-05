import { parseArgs } from 'node:util';
import { findReviewableUnreferencedCssSelectors } from '../analysis/css-usage-analyzer';
import type { SelectorAnalysis } from '../analysis/selector-analysis';
import { join } from 'node:path';

export interface CssAgentCliOutput {
	reviewableUnreferencedSelectors: SelectorAnalysis[];
}

/**
 * Analyse les sélecteurs déclarés dans les sources SCSS à partir des pages HTML
 * générées, puis renvoie un rapport JSON des sélecteurs sans usage repéré
 * retenus pour une revue avant toute décision de suppression.
 *
 * Les options `--scss-directory` et `--html-directory` sont prioritaires.
 * Avec `--project-directory`, les chemins par défaut sont `src/scss` et `build`.
 *
 * @param args Arguments de la ligne de commande après le nom du script.
 * @throws Si les arguments sont invalides ou si l’un des deux répertoires
 * nécessaires à l’analyse ne peut pas être déterminé.
 */
export async function executeCssAgentCli(
	args: readonly string[],
): Promise<string> {
	const { values } = parseArgs({
		args: [...args],
		options: {
			'scss-directory': {
				type: 'string',
			},
			'html-directory': {
				type: 'string',
			},
			'project-directory': {
				type: 'string',
			},
		},
		strict: true,
	});

	// Chaque répertoire fourni explicitement est prioritaire.
	// Avec --project-directory, la CLI cherche par défaut les sources SCSS dans src/scss
	// et les pages HTML générées dans build. L’analyse requiert les deux répertoires.
	const projectDirectory: string | undefined = values['project-directory'];

	const scssDirectory: string | undefined =
		values['scss-directory'] ??
		(projectDirectory === undefined
			? undefined
			: join(projectDirectory, 'src', 'scss'));

	const htmlDirectory: string | undefined =
		values['html-directory'] ??
		(projectDirectory === undefined
			? undefined
			: join(projectDirectory, 'build'));

	if (scssDirectory === undefined) {
		throw new Error('Provide --scss-directory or --project-directory');
	}

	if (htmlDirectory === undefined) {
		throw new Error('Provide --html-directory or --project-directory');
	}

	// Le rapport JSON liste les sélecteurs sans usage repéré que l’analyseur
	// retient pour une revue avant toute décision de suppression.
	const selectors: SelectorAnalysis[] =
		await findReviewableUnreferencedCssSelectors(scssDirectory, htmlDirectory);

	const output: CssAgentCliOutput = {
		reviewableUnreferencedSelectors: selectors,
	};

	return JSON.stringify(output);
}

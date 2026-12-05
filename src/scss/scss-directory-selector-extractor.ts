import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { findScssFiles } from './scss-file-finder';
import { extractSelectorCandidatesFromScss } from './scss-selector-extractor';
import { SelectorCandidate } from '../analysis/selector-analysis';

/**
 * Extrait les sélecteurs candidats d’un fichier SCSS. Le chemin relatif
 * est transmis à l’extracteur pour que chaque candidat puisse être
 * rattaché à sa déclaration dans les sources lors de la revue.
 *
 * @param directory Répertoire racine des sources SCSS.
 * @param scssFile Chemin du fichier SCSS relatif à ce répertoire.
 */
async function extractSelectorCandidatesFromScssFile(
	directory: string,
	scssFile: string,
): Promise<SelectorCandidate[]> {
	const scssContent: string = await readFile(join(directory, scssFile), 'utf8');

	return extractSelectorCandidatesFromScss(scssContent, scssFile);
}

/**
 * Constitue la liste des sélecteurs à soumettre à l’analyse d’usage.
 * Le périmètre est celui des fichiers retenus par `findScssFiles`.
 * Les candidats de tous ces fichiers sont réunis sans dédoublonnage,
 * ce qui permet de retrouver chaque déclaration à son emplacement d’origine.
 *
 * @param directory Répertoire racine des sources SCSS à analyser.
 */
export async function extractSelectorCandidatesFromScssDirectory(
	directory: string,
): Promise<SelectorCandidate[]> {
	const scssFiles: string[] = await findScssFiles(directory);

	const candidatesByFile: SelectorCandidate[][] = await Promise.all(
		scssFiles.map(
			(scssFile: string): Promise<SelectorCandidate[]> =>
				extractSelectorCandidatesFromScssFile(directory, scssFile),
		),
	);

	return candidatesByFile.flat();
}

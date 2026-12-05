import fastGlob from 'fast-glob';

/**
 * Détermine le périmètre des sources SCSS à analyser en recherchant les
 * fichiers `.scss` à la racine du répertoire et dans ses sous-répertoires.
 *
 * @param directory Répertoire racine des sources SCSS.
 * @returns Chemins relatifs triés pour que l’analyse traite les fichiers
 * dans un ordre stable, quel que soit l’ordre de découverte.
 */
export async function findScssFiles(directory: string): Promise<string[]> {
	const scssFiles: string[] = await fastGlob('**/*.scss', {
		cwd: directory,
		onlyFiles: true,
	});

	return [...scssFiles].sort();
}

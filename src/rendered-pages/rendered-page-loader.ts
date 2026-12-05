import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import fastGlob from 'fast-glob';
import { JSDOM } from 'jsdom';
import { RenderedPage } from './dom-match-evidence-finder';

/**
 * Construit le DOM d’une page à partir du HTML généré. L’analyse peut ainsi
 * rechercher les sélecteurs dans les éléments présents dans le fichier.
 *
 * @param htmlFile Chemin du fichier HTML à charger.
 * @param page Identifiant de la page qui figurera dans les preuves d’usage.
 */
export async function loadRenderedPage(
	htmlFile: string,
	page: string,
): Promise<RenderedPage> {
	const htmlContent: string = await readFile(htmlFile, 'utf8');
	const dom: JSDOM = new JSDOM(htmlContent);

	return {
		page,
		document: dom.window.document,
	};
}

/**
 * Charge les fichiers `.html` situés directement à la racine du répertoire.
 * Le périmètre de l’analyse DOM se limite à ces fichiers. Les pages HTML
 * situées dans des sous-répertoires sont exclues.
 *
 * @param directory Répertoire contenant les pages HTML générées.
 */
export async function loadRenderedPagesFromDirectory(
	directory: string,
): Promise<RenderedPage[]> {
	const htmlFiles: string[] = await fastGlob('*.html', {
		cwd: directory,
		onlyFiles: true,
	});

	return Promise.all(
		htmlFiles.map(
			async (htmlFile: string): Promise<RenderedPage> =>
				loadRenderedPage(
					join(directory, htmlFile),
					getPageFromHtmlFile(htmlFile),
				),
		),
	);
}

/**
 * Déduit l’identifiant affiché dans les preuves d’usage à partir du nom
 * du fichier HTML. `index.html` représente la page d’accueil (`/`).
 * Pour les autres fichiers, `contact.html` donne par exemple `/contact`.
 */
function getPageFromHtmlFile(htmlFile: string): string {
	const fileName: string = basename(htmlFile, '.html');

	return fileName === 'index' ? '/' : `/${fileName}`;
}

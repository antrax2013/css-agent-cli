#!/usr/bin/env node

import { executeCssAgentCli } from './css-agent-cli';

// Lance l’analyse d’usage des sélecteurs CSS demandée en ligne de commande.
// Écrit le rapport JSON sur la sortie standard pour qu’un agent ou un script puisse l’exploiter.

const jsonOutput: string = await executeCssAgentCli(process.argv.slice(2));

process.stdout.write(`${jsonOutput}\n`);

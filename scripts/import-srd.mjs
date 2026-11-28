/**
 * Rebuilds src/data/srd.generated.json from vendor/5e-database/5e-SRD-Monsters.json.
 *
 *   npm run import-srd            write the file and print a summary
 *   npm run import-srd -- --all   also print every warning
 *
 * The converter is TypeScript (src/data/srd/convert.ts), so it is bundled with esbuild first.
 */
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'vendor', '5e-database', '5e-SRD-Monsters.json');
const target = join(root, 'src', 'data', 'srd.generated.json');
const cache = join(root, 'node_modules', '.cache', 'augury');
const bundle = join(cache, 'convert.mjs');

mkdirSync(cache, { recursive: true });
await build({
  entryPoints: [join(root, 'src', 'data', 'srd', 'convert.ts')],
  outfile: bundle,
  bundle: true,
  format: 'esm',
  platform: 'node',
  logLevel: 'warning',
});
const { convertAll } = await import(`${pathToFileURL(bundle).href}?t=${Date.now()}`);

const raw = JSON.parse(readFileSync(source, 'utf8'));
const { monsters, warnings } = convertAll(raw);

// One monster per line: small on disk and readable in a diff.
writeFileSync(target, `[\n${monsters.map((m) => JSON.stringify(m)).join(',\n')}\n]\n`);

const played = monsters.filter((m) => m.actions.some((a) => a.kind !== 'multi')).length;
const notes = monsters.reduce((n, m) => n + m.unmodeled.length, 0);
console.log(`${monsters.length} monsters written to src/data/srd.generated.json`);
console.log(`${played} have at least one action the simulator can play; ${monsters.length - played} have none`);
console.log(`${notes} features listed as not simulated`);
console.log(`${warnings.length} warnings${process.argv.includes('--all') ? ':' : ' (run with -- --all to list them)'}`);
if (process.argv.includes('--all')) for (const w of warnings) console.log(`  ${w}`);

// Builds the desktop app's two small programs into app/: the server that serves the built
// page and the Claude Code helper (serve.mjs), and what the shortcut runs (launch.mjs).
// `npm run app:build` runs `vite build` first, then this.
import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
if (!existsSync(join(root, 'dist', 'index.html'))) {
  console.error('No dist/index.html. Run vite build first (npm run app:build does both).');
  process.exit(1);
}

for (const [entry, out] of [
  ['server/serve-main.ts', 'app/serve.mjs'],
  ['server/launch.ts', 'app/launch.mjs'],
]) {
  await build({
    entryPoints: [join(root, entry)],
    outfile: join(root, out),
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    logLevel: 'warning',
  });
  console.log(`Built ${out}`);
}

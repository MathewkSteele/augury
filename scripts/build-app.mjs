// Builds the desktop app's two small programs into app/: the server that serves the built
// page and the Claude Code helper (serve.mjs), and what the shortcut runs (launch.mjs).
// `npm run app:build` runs `vite build` first, then this.
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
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

// A server left running from the last build would go on answering with the old code until the
// computer restarts, so swap it for the new one.
const stop = spawnSync(process.execPath, [join(root, 'scripts', 'stop-app.mjs')], { encoding: 'utf8' });
if (stop.stdout.includes('Stopped')) {
  const start = spawnSync(process.execPath, [join(root, 'app', 'launch.mjs'), '--no-window'], { encoding: 'utf8' });
  console.log(start.status === 0 ? 'Restarted the Augury server on the new build.' : 'Stopped the old Augury server. The shortcut starts the new one.');
}

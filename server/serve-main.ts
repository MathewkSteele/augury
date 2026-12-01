/**
 * Starts the app server. Built to app/serve.mjs by `npm run app:build`; the launcher starts it
 * in the background when it isn't already running.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAppServer } from './serve';
import { documentsFolder } from './saves';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.AUGURY_PORT ?? 5820);
const root = process.env.AUGURY_DIST ?? join(here, '..', 'dist');

// Campaigns are saved as files in Documents\Augury (which OneDrive backs up, when it's on).
const saves = process.env.AUGURY_SAVES ?? join(documentsFolder(), 'Augury');

const server = createAppServer({ root, saves: { dir: saves } });
server.on('error', (err: NodeJS.ErrnoException) => {
  // Another copy, or the dev server, already has the port. That's fine: it serves the same app.
  if (err.code === 'EADDRINUSE') process.exit(0);
  console.error(err);
  process.exit(1);
});
// Only this computer can reach it.
server.listen(port, '127.0.0.1', () => {
  console.log(`Augury is running at http://localhost:${port}/`);
});

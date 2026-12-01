/**
 * What the desktop shortcut runs. Starts the app server if it isn't running yet, waits for it,
 * then opens Augury in its own window (Edge or Chrome in app mode: no tabs, no address bar).
 * Built to app/launch.mjs by `npm run app:build`.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.AUGURY_PORT ?? 5820);
const url = `http://localhost:${port}/`;

/** True when something on the port is serving Augury: this server, or the dev server. */
export async function isUp(address: string = url): Promise<boolean> {
  try {
    const res = await fetch(address, { signal: AbortSignal.timeout(1500) });
    return res.ok && (await res.text()).includes('<title>Augury</title>');
  } catch {
    return false;
  }
}

/** The browsers that can open a page as an app window, in order of preference. */
export function browsers(env: NodeJS.ProcessEnv = process.env): string[] {
  const pf86 = env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
  const pf = env.ProgramFiles ?? 'C:\\Program Files';
  const local = env.LOCALAPPDATA ?? '';
  return [
    join(pf86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(pf, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    join(pf, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    join(pf86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    local && join(local, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ].filter(Boolean);
}

async function main() {
  if (!(await isUp())) {
    const server = join(here, 'serve.mjs');
    if (!existsSync(server)) throw new Error(`Can't find ${server}. Run npm run app:build in the augury folder.`);
    spawn(process.execPath, [server], { detached: true, stdio: 'ignore', windowsHide: true, env: { ...process.env, AUGURY_PORT: String(port) } }).unref();
    let ready = false;
    for (let i = 0; i < 60 && !ready; i++) {
      await new Promise((r) => setTimeout(r, 250));
      ready = await isUp();
    }
    if (!ready) throw new Error('The Augury server didn’t start.');
  }
  if (process.argv.includes('--no-window')) return;

  const browser = browsers().find((b) => existsSync(b));
  if (browser) {
    spawn(browser, [`--app=${url}`, '--window-size=1440,960'], { detached: true, stdio: 'ignore' }).unref();
  } else {
    // No Edge or Chrome: open it in whatever the default browser is.
    spawn('cmd', ['/c', 'start', '""', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
}

/** The shortcut runs with no console, so a failure has to be shown in a box or nobody sees it. */
function showError(message: string) {
  const text = message.replace(/'/g, "''");
  spawn(
    'powershell',
    ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show('${text}', 'Augury')`],
    { detached: true, stdio: 'ignore', windowsHide: true },
  ).unref();
}

const direct = process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase();
if (direct) {
  main().catch((err) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    if (!process.argv.includes('--no-window')) showError(`Augury couldn’t start. ${message}`);
    process.exitCode = 1;
  });
}

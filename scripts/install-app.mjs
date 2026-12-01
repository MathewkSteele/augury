// Puts an Augury shortcut on the desktop and in the Start menu. The shortcut starts Node with no
// console window (conhost --headless) and runs app/launch.mjs. Add --remove to take them away.
// Run with: npm run app:install
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const launcher = join(root, 'app', 'launch.mjs');
const icon = join(root, 'dist', 'augury.ico');
const remove = process.argv.includes('--remove');

if (!remove && (!existsSync(launcher) || !existsSync(icon))) {
  console.error('Build the app first: npm run app:build');
  process.exit(1);
}

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const conhost = join(process.env.WINDIR ?? 'C:\\Windows', 'System32', 'conhost.exe');
const script = remove
  ? `
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $p = Join-Path $dir 'Augury.lnk'
  if (Test-Path $p) { Remove-Item $p; "Removed $p" }
}`
  : `
$shell = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $p = Join-Path $dir 'Augury.lnk'
  $s = $shell.CreateShortcut($p)
  $s.TargetPath = ${q(conhost)}
  $s.Arguments = ${q(`--headless "${process.execPath}" "${launcher}"`)}
  $s.WorkingDirectory = ${q(join(root, 'app'))}
  $s.IconLocation = ${q(`${icon},0`)}
  $s.Description = 'Augury: learn to run D&D, plan your campaign, and keep track of it'
  $s.Save()
  "Made $p"
}`;

const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8' });
process.stdout.write(r.stdout);
if (r.status !== 0) {
  process.stderr.write(r.stderr);
  process.exit(r.status ?? 1);
}

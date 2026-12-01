// Stops the background Augury server (app/serve.mjs), if it's running. Handy before `npm run dev`,
// which wants the same port. Run with: npm run app:stop
import { spawnSync } from 'node:child_process';

const port = Number(process.env.AUGURY_PORT ?? 5820);
const script = `
$c = Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $c) { 'Augury isn''t running.'; exit 0 }
$p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"
if ($p.CommandLine -like '*serve.mjs*') { Stop-Process -Id $p.ProcessId -Force; 'Stopped the Augury server.' }
else { 'Something else is using port ${port} (probably npm run dev), so it was left alone.' }`;

const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8' });
process.stdout.write(r.stdout);
if (r.status !== 0) process.stderr.write(r.stderr);

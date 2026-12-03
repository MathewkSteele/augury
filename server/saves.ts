/**
 * Keeps each campaign as a file on this computer, so clearing the browser's data can't lose it.
 * The app sends the campaign here a moment after every change. Each campaign is one file named
 * after it, in the same format as Campaign > Save a backup file, so Open a backup file reads it.
 *
 * Before a save replaces a version written in an earlier hour, that version is copied into
 * "Older copies" first. So there's one copy for each hour you worked, the last 48 of them, and a
 * mistake that got saved can still be got back by opening an older copy.
 */
import { spawn, spawnSync } from 'node:child_process';
import { copyFile, mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { Plugin } from 'vite';
import { refusal } from './claudeCode';

export const MAX_SAVE = 10_000_000;
export const OLDER = 'Older copies';

export interface SavesOptions {
  /** the folder the campaigns are kept in */
  dir: string;
  /** how many older copies to keep of each campaign */
  keep?: number;
  /** opens the folder in File Explorer; the tests swap it out */
  reveal?: (dir: string) => void;
}

export interface SavedCampaign {
  file: string;
  name: string;
  points: number;
  /** when the file was last written, epoch ms */
  saved: number;
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

/** A file name Windows accepts, made from the campaign's name. */
export function fileStem(name: string): string {
  let s = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '');
  if (!s) s = 'Untitled campaign';
  if (RESERVED.test(s.split('.')[0].trim())) s = `${s} campaign`;
  return s;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The hour a time falls in, as it appears in an older copy's name: `2026-12-01 21.00`. */
export function hourStamp(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}.00`;
}

/** Pulls the Documents folder out of `reg query` output for the Personal shell folder. */
export function readShellFolder(stdout: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const m = /Personal\s+REG_(?:EXPAND_)?SZ\s+(.+)/.exec(stdout);
  if (!m) return null;
  return m[1].trim().replace(/%([^%]+)%/g, (all, name: string) => env[name] ?? all);
}

/** Where Windows keeps this person's Documents, which OneDrive may have moved. */
export function documentsFolder(): string {
  const r = spawnSync(
    'reg',
    ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders', '/v', 'Personal'],
    { encoding: 'utf8', windowsHide: true },
  );
  return readShellFolder(r.stdout ?? '') ?? join(homedir(), 'Documents');
}

/** The shape check a save has to pass. The app reads the file back with its own, stricter one. */
export function looksLikeCampaign(c: unknown): c is { name: string; points: unknown[] } {
  const x = c as Record<string, unknown> | null;
  return (
    !!x &&
    typeof x === 'object' &&
    !Array.isArray(x) &&
    typeof x.name === 'string' &&
    Array.isArray(x.points) &&
    Array.isArray(x.threads) &&
    Array.isArray(x.entities) &&
    Array.isArray(x.sessions)
  );
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const code = (e: unknown) => (e as NodeJS.ErrnoException)?.code;

function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

type Next = (err?: unknown) => void;

export function createSaves(options: SavesOptions) {
  const dir = options.dir;
  const older = join(dir, OLDER);
  const keep = options.keep ?? 48;
  const reveal =
    options.reveal ??
    ((d: string) => {
      spawn('explorer.exe', [d], { detached: true, stdio: 'ignore' }).unref();
    });
  let queue: Promise<unknown> = Promise.resolve();
  let n = 0;

  async function list(): Promise<SavedCampaign[]> {
    let names: string[];
    try {
      names = (await readdir(dir)).filter((f) => f.toLowerCase().endsWith('.json'));
    } catch {
      return [];
    }
    const out: SavedCampaign[] = [];
    for (const file of names) {
      try {
        const path = join(dir, file);
        const st = await stat(path);
        if (!st.isFile()) continue;
        const data = JSON.parse(await readFile(path, 'utf8')) as { campaign?: unknown };
        const c = data?.campaign ?? data;
        if (!looksLikeCampaign(c)) continue;
        out.push({ file, name: c.name, points: c.points.length, saved: Math.round(st.mtimeMs) });
      } catch {
        /* not a campaign file; leave it be */
      }
    }
    return out.sort((a, b) => b.saved - a.saved);
  }

  async function prune(stem: string) {
    const esc = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mine = new RegExp(`^${esc} \\d{4}-\\d{2}-\\d{2} \\d{2}\\.00\\.json$`);
    // The stamp sorts by time, so the oldest come first.
    const copies = (await readdir(older)).filter((f) => mine.test(f)).sort();
    for (const f of copies.slice(0, Math.max(0, copies.length - keep))) await rm(join(older, f), { force: true });
  }

  async function writeOver(file: string, body: string) {
    const tmp = join(dir, `~$${basename(file)}.${process.pid}.${++n}.tmp`);
    await writeFile(tmp, body, 'utf8');
    for (let i = 0; ; i++) {
      try {
        return await rename(tmp, file);
      } catch (e) {
        // OneDrive or a virus scanner can hold the file for a moment.
        if (i >= 6 || !['EPERM', 'EBUSY', 'EACCES'].includes(code(e) ?? '')) {
          await rm(tmp, { force: true });
          throw e;
        }
        await sleep(40 * 2 ** i);
      }
    }
  }

  async function save(campaign: { name: string; points: unknown[] }): Promise<SavedCampaign> {
    const stem = fileStem(campaign.name);
    const file = join(dir, `${stem}.json`);
    await mkdir(dir, { recursive: true });
    const now = new Date();
    try {
      const was = await stat(file);
      if (hourStamp(was.mtime) !== hourStamp(now)) {
        await mkdir(older, { recursive: true });
        await copyFile(file, join(older, `${stem} ${hourStamp(was.mtime)}.json`));
        await prune(stem);
      }
    } catch (e) {
      if (code(e) !== 'ENOENT') throw e;
    }
    await writeOver(file, JSON.stringify({ app: 'augury', version: 1, saved: now.toISOString(), campaign }, null, 2));
    return { file: `${stem}.json`, name: campaign.name, points: campaign.points.length, saved: now.getTime() };
  }

  async function body(req: IncomingMessage): Promise<unknown> {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > MAX_SAVE) throw Object.assign(new Error('That campaign is too big to save.'), { status: 413 });
      chunks.push(chunk as Buffer);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      throw Object.assign(new Error('The request wasn’t JSON.'), { status: 400 });
    }
  }

  return async function saves(req: IncomingMessage, res: ServerResponse, next: Next) {
    const no = refusal(req);
    if (no) return json(res, 403, { error: no });
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (req.method === 'GET' && path === '/') return json(res, 200, { folder: dir, campaigns: await list() });

      if (req.method === 'GET' && path === '/file') {
        const file = url.searchParams.get('name') ?? '';
        // Either kind of slash is refused, whichever system this runs on, so a name can only ever be a file in the folder.
        if (!file.toLowerCase().endsWith('.json') || /[\\/]/.test(file) || basename(file) !== file || file.startsWith('~$') || file.startsWith('..')) {
          return json(res, 400, { error: 'That isn’t a campaign file name.' });
        }
        try {
          const text = await readFile(join(dir, file), 'utf8');
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
          return res.end(text);
        } catch {
          return json(res, 404, { error: 'That campaign file isn’t there any more.' });
        }
      }

      if (req.method === 'POST' && path === '/') {
        const data = (await body(req)) as { campaign?: unknown } | null;
        const campaign = data?.campaign;
        if (!looksLikeCampaign(campaign)) return json(res, 400, { error: 'That isn’t a campaign.' });
        // One save at a time, so two quick ones can't trip over each other's files.
        const done = queue.then(() => save(campaign));
        queue = done.catch(() => undefined);
        return json(res, 200, await done);
      }

      if (req.method === 'POST' && path === '/reveal') {
        await mkdir(dir, { recursive: true });
        reveal(dir);
        return json(res, 200, { folder: dir });
      }
    } catch (e) {
      const status = (e as { status?: number }).status ?? 500;
      const message = e instanceof Error ? e.message : String(e);
      return json(res, status, { error: status === 500 ? `Couldn’t write the file: ${message}` : message });
    }
    return next();
  };
}

/** The same saving for `npm run dev`, into a folder of its own so test campaigns stay apart from real ones. */
export function campaignSaves(options: SavesOptions): Plugin {
  const handler = createSaves(options);
  return {
    name: 'augury-campaign-saves',
    configureServer(server) {
      server.middlewares.use('/api/campaigns', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/campaigns', handler);
    },
  };
}

/**
 * Serves the built app (the dist folder) and the Claude Code helper, without Vite. This is what
 * runs behind the desktop shortcut, so `npm run dev` doesn't have to be left open.
 */
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createBridge, refusal, type BridgeOptions } from './claudeCode';
import { createSaves, type SavesOptions } from './saves';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

export interface AppServerOptions {
  /** the built app: the folder `vite build` writes */
  root: string;
  bridge?: BridgeOptions;
  /** where campaigns are saved as files; without it, the app keeps them in the browser only */
  saves?: SavesOptions;
}

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function send(res: ServerResponse, code: number, text: string) {
  res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
  res.end(text);
}

export function createAppServer(options: AppServerOptions): Server {
  const root = resolve(options.root);
  const bridge = createBridge(options.bridge);
  const saves = options.saves && createSaves(options.saves);

  const serveFile = (req: IncomingMessage, res: ServerResponse, path: string) => {
    const hashed = path.includes(`${sep}assets${sep}`);
    res.writeHead(200, {
      'content-type': TYPES[extname(path).toLowerCase()] ?? 'application/octet-stream',
      // Built assets have a hash in their name, so they can be kept; the page itself can't.
      'cache-control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(path).pipe(res);
  };

  return createServer((req, res) => {
    const no = refusal(req);
    if (no) return send(res, 403, no);

    const url = req.url ?? '/';
    if (url === '/api/claude' || url.startsWith('/api/claude/') || url.startsWith('/api/claude?')) {
      req.url = url.slice('/api/claude'.length) || '/';
      return void bridge(req, res, () => send(res, 404, 'Not found.'));
    }
    if (saves && (url === '/api/campaigns' || url.startsWith('/api/campaigns/') || url.startsWith('/api/campaigns?'))) {
      req.url = url.slice('/api/campaigns'.length) || '/';
      return void saves(req, res, () => send(res, 404, 'Not found.'));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Only GET here.');

    let path: string;
    try {
      path = decodeURIComponent(url.split('?')[0]);
    } catch {
      return send(res, 400, 'Bad address.');
    }
    const file = normalize(join(root, path));
    // Nothing outside the built app, however the address is dressed up.
    if (file !== root && !file.startsWith(root + sep)) return send(res, 403, 'Not here.');
    if (isFile(file)) return serveFile(req, res, file);
    // An address with no file extension is a page of the app; anything else is simply missing.
    if (!extname(path)) return serveFile(req, res, join(root, 'index.html'));
    return send(res, 404, 'Not found.');
  });
}

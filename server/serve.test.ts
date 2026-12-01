import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { browsers, isUp } from './launch';
import { createAppServer } from './serve';

const FAKE = fileURLToPath(new URL('./fake-claude.mjs', import.meta.url));
const ROOT = join(tmpdir(), `augury-dist-test-${process.pid}`);
const CWD = join(tmpdir(), `augury-serve-cwd-${process.pid}`);

let server: Server;
let port: number;

beforeAll(async () => {
  mkdirSync(join(ROOT, 'assets'), { recursive: true });
  writeFileSync(join(ROOT, 'index.html'), '<!doctype html><title>Augury</title><div id="root"></div>');
  writeFileSync(join(ROOT, 'assets', 'index-abc123.js'), 'console.log("app")');
  writeFileSync(join(ROOT, 'augury.ico'), Buffer.from([0, 0, 1, 0]));
  writeFileSync(join(tmpdir(), `augury-secret-${process.pid}.txt`), 'not for the web');
  server = createAppServer({ root: ROOT, bridge: { command: process.execPath, prefixArgs: [FAKE], cwd: CWD } });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.close();
  rmSync(ROOT, { recursive: true, force: true });
  rmSync(CWD, { recursive: true, force: true });
  rmSync(join(tmpdir(), `augury-secret-${process.pid}.txt`), { force: true });
});

const get = (path: string, headers: Record<string, string> = {}, method = 'GET', body?: string) =>
  new Promise<{ status: number; type: string; cache: string; text: string }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () =>
        resolve({ status: res.statusCode ?? 0, type: String(res.headers['content-type'] ?? ''), cache: String(res.headers['cache-control'] ?? ''), text }),
      );
    });
    req.on('error', reject);
    req.end(body);
  });

describe('the app server', () => {
  it('serves the page, and doesn’t let it be kept stale', async () => {
    const r = await get('/');
    expect(r.status).toBe(200);
    expect(r.type).toContain('text/html');
    expect(r.cache).toBe('no-cache');
    expect(r.text).toContain('<title>Augury</title>');
  });

  it('serves built files with the right type, and lets hashed ones be kept', async () => {
    const js = await get('/assets/index-abc123.js');
    expect(js).toMatchObject({ status: 200, text: 'console.log("app")' });
    expect(js.type).toContain('text/javascript');
    expect(js.cache).toContain('immutable');
    expect((await get('/augury.ico')).type).toBe('image/x-icon');
  });

  it('answers any page of the app with the app, and a missing file with a 404', async () => {
    expect((await get('/learn')).text).toContain('<title>Augury</title>');
    expect((await get('/missing.png')).status).toBe(404);
  });

  it('never hands out anything outside the built app', async () => {
    for (const path of [
      `/%2e%2e/augury-secret-${process.pid}.txt`,
      `/..%2f..%2faugury-secret-${process.pid}.txt`,
      `/assets/%2e%2e/%2e%2e/augury-secret-${process.pid}.txt`,
    ]) {
      const r = await get(path);
      expect(r.status, path).toBeGreaterThanOrEqual(400);
      expect(r.text).not.toContain('not for the web');
    }
    expect((await get('/%E0%A4%A')).status).toBe(400);
  });

  it('only answers requests for localhost', async () => {
    expect((await get('/', { host: 'evil.example' })).status).toBe(403);
    expect((await get('/', { host: `192.168.1.4:${port}` })).status).toBe(403);
  });

  it('only serves files, and passes /api/claude to the Claude Code helper', async () => {
    expect((await get('/', { 'x-augury': '1' }, 'POST', 'x')).status).toBe(405);
    const status = await get('/api/claude/status');
    expect(JSON.parse(status.text)).toMatchObject({ available: true, loggedIn: true, plan: 'max' });
    const ask = await get(
      '/api/claude',
      { 'x-augury': '1', 'content-type': 'application/json' },
      'POST',
      JSON.stringify({ model: 'claude-fable-5-2', system: ['I'], messages: [{ role: 'user', text: 'hello' }] }),
    );
    expect(ask.status).toBe(200);
    expect(ask.type).toContain('application/x-ndjson');
    expect(ask.text.trim().split('\n').pop()).toContain('"t":"done"');
  });
});

describe('the launcher', () => {
  it('knows when Augury is already being served, and when it isn’t', async () => {
    expect(await isUp(`http://127.0.0.1:${port}/`)).toBe(true);
    const closed = createAppServer({ root: ROOT });
    await new Promise<void>((r) => closed.listen(0, '127.0.0.1', r));
    const gone = (closed.address() as AddressInfo).port;
    await new Promise<void>((r) => closed.close(() => r()));
    expect(await isUp(`http://127.0.0.1:${gone}/`)).toBe(false);
  });

  it('looks for Edge first, then Chrome', () => {
    const list = browsers({ 'ProgramFiles(x86)': 'X86', ProgramFiles: 'PF', LOCALAPPDATA: 'LOCAL' });
    expect(list[0]).toMatch(/X86.Microsoft.Edge.Application.msedge\.exe$/);
    expect(list[1]).toMatch(/PF.Microsoft.Edge/);
    expect(list.slice(2).every((b) => b.endsWith('chrome.exe'))).toBe(true);
  });
});

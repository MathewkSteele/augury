import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { readCampaign } from '../src/story/campaign';
import { createAppServer } from './serve';
import { fileStem, hourStamp, OLDER, readShellFolder } from './saves';

const ROOT = join(tmpdir(), `augury-saves-dist-${process.pid}`);
const DIR = join(tmpdir(), `augury-saves-${process.pid}`);
const revealed: string[] = [];

let server: Server;
let port: number;

beforeAll(async () => {
  mkdirSync(ROOT, { recursive: true });
  writeFileSync(join(ROOT, 'index.html'), '<!doctype html><title>Augury</title>');
  server = createAppServer({ root: ROOT, saves: { dir: DIR, keep: 2, reveal: (d) => revealed.push(d) } });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as AddressInfo).port;
});

afterAll(() => {
  server.close();
  rmSync(ROOT, { recursive: true, force: true });
  rmSync(DIR, { recursive: true, force: true });
});

beforeEach(() => rmSync(DIR, { recursive: true, force: true }));

const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = { 'x-augury': '1' }) =>
  new Promise<{ status: number; json: any }>((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers: { 'content-type': 'application/json', ...headers } }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () => {
        let json: unknown = text;
        try {
          json = JSON.parse(text);
        } catch {
          /* a refusal is plain text */
        }
        resolve({ status: res.statusCode ?? 0, json });
      });
    });
    req.on('error', reject);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });

const campaign = (name: string, points = 1) => ({
  name,
  session: 1,
  sessions: [{ n: 1, started: 1 }],
  points: Array.from({ length: points }, (_, i) => ({ id: `p${i}`, text: `Point ${i}`, kind: 'beat', session: 1, at: 1, cast: [], threads: [] })),
  threads: [],
  entities: [],
});

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);

describe('saving campaigns as files', () => {
  it('writes each campaign to a file named after it, in the backup format', async () => {
    const r = await call('POST', '/api/campaigns', { campaign: campaign('Last Ferry to Hollowmere', 3) });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ file: 'Last Ferry to Hollowmere.json', name: 'Last Ferry to Hollowmere', points: 3 });
    const data = JSON.parse(readFileSync(join(DIR, 'Last Ferry to Hollowmere.json'), 'utf8'));
    expect(data).toMatchObject({ app: 'augury', version: 1 });
    expect(readCampaign(data)?.points).toHaveLength(3);
    // nothing half-written is left lying about
    expect(readdirSync(DIR).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });

  it('lists what’s saved, newest first, and hands a file back', async () => {
    await call('POST', '/api/campaigns', { campaign: campaign('Older one') });
    utimesSync(join(DIR, 'Older one.json'), hoursAgo(5), hoursAgo(5));
    await call('POST', '/api/campaigns', { campaign: campaign('Newer one', 2) });
    writeFileSync(join(DIR, 'notes.json'), '{"not":"a campaign"}');
    const list = await call('GET', '/api/campaigns');
    expect(list.json.folder).toBe(DIR);
    expect(list.json.campaigns.map((c: { name: string }) => c.name)).toEqual(['Newer one', 'Older one']);
    const one = await call('GET', `/api/campaigns/file?name=${encodeURIComponent('Newer one.json')}`);
    expect(readCampaign(one.json)?.name).toBe('Newer one');
  });

  it('says so when nothing is saved yet', async () => {
    expect((await call('GET', '/api/campaigns')).json).toEqual({ folder: DIR, campaigns: [] });
  });

  it('keeps the version from an earlier hour before writing over it, and only so many of them', async () => {
    const file = join(DIR, 'Hollowmere.json');
    const save = (points: number) => call('POST', '/api/campaigns', { campaign: campaign('Hollowmere', points) });
    await save(1);
    await save(2); // same hour: nothing kept
    expect(existsSync(join(DIR, OLDER))).toBe(false);

    for (const [ago, points] of [
      [30, 3],
      [20, 4],
      [10, 5],
    ] as const) {
      utimesSync(file, hoursAgo(ago), hoursAgo(ago));
      await save(points);
    }
    const copies = readdirSync(join(DIR, OLDER)).sort();
    // three were made, two are kept: the most recent
    expect(copies).toEqual([`Hollowmere ${hourStamp(hoursAgo(20))}.json`, `Hollowmere ${hourStamp(hoursAgo(10))}.json`]);
    expect(readCampaign(JSON.parse(readFileSync(join(DIR, OLDER, copies[1]), 'utf8')))?.points).toHaveLength(4);
    expect(readCampaign(JSON.parse(readFileSync(file, 'utf8')))?.points).toHaveLength(5);
  });

  it('lets two saves at once both finish, the later one winning', async () => {
    const [a, b] = await Promise.all([
      call('POST', '/api/campaigns', { campaign: campaign('Race', 1) }),
      call('POST', '/api/campaigns', { campaign: campaign('Race', 2) }),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(readCampaign(JSON.parse(readFileSync(join(DIR, 'Race.json'), 'utf8')))?.points).toHaveLength(2);
  });

  it('turns away what isn’t a campaign, a page that isn’t Augury, and names that reach outside the folder', async () => {
    expect((await call('POST', '/api/campaigns', { campaign: { name: 'x' } })).status).toBe(400);
    expect((await call('POST', '/api/campaigns', { campaign: campaign('x') }, {})).status).toBe(403);
    expect((await call('POST', '/api/campaigns', { campaign: campaign('x') }, { 'x-augury': '1', origin: 'http://evil.example' })).status).toBe(403);
    for (const name of ['../secret.json', '..\\secret.json', 'C:\\secret.json', 'notes.txt', '~$x.json']) {
      expect((await call('GET', `/api/campaigns/file?name=${encodeURIComponent(name)}`)).status, name).toBe(400);
    }
    expect((await call('GET', '/api/campaigns/file?name=missing.json')).status).toBe(404);
  });

  it('opens the folder when asked', async () => {
    expect((await call('POST', '/api/campaigns/reveal', {})).status).toBe(200);
    expect(revealed.at(-1)).toBe(DIR);
  });
});

describe('file names', () => {
  it('makes names Windows accepts', () => {
    expect(fileStem('Last Ferry to Hollowmere')).toBe('Last Ferry to Hollowmere');
    expect(fileStem('What: the <Drowned> God?')).toBe('What the Drowned God');
    expect(fileStem('A/B\\C')).toBe('A B C');
    expect(fileStem('   ')).toBe('Untitled campaign');
    expect(fileStem('The end...')).toBe('The end');
    expect(fileStem('con')).toBe('con campaign');
    expect(fileStem('x'.repeat(200))).toHaveLength(80);
  });

  it('stamps an older copy with its hour', () => {
    expect(hourStamp(new Date(2026, 11, 1, 21, 47))).toBe('2026-12-01 21.00');
  });

  it('finds Documents, wherever OneDrive moved it', () => {
    const out = '\r\nHKEY_CURRENT_USER\\...\\User Shell Folders\r\n    Personal    REG_EXPAND_SZ    %USERPROFILE%\\OneDrive\\Documents\r\n';
    expect(readShellFolder(out, { USERPROFILE: 'C:\\Users\\dm' })).toBe('C:\\Users\\dm\\OneDrive\\Documents');
    expect(readShellFolder('    Personal    REG_SZ    D:\\Docs\r\n')).toBe('D:\\Docs');
    expect(readShellFolder('ERROR: nothing')).toBeNull();
  });
});

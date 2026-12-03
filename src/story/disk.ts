/**
 * Saving the campaign as a file on this computer, through the app's own server (see
 * server/saves.ts). The browser copy is still the one the app works from; the file is there so
 * that clearing the browser's data, or switching Edge profiles, can't lose a campaign.
 */
import { create } from 'zustand';
import { hosted } from '../hosted';
import { isEmpty, readCampaign } from './campaign';
import type { Campaign } from './types';

export interface SavedCampaign {
  file: string;
  name: string;
  points: number;
  /** epoch ms */
  saved: number;
}

export interface DiskState {
  /** the folder campaigns are saved in; null while finding out, false when there's no server to save through */
  folder: string | null | false;
  campaigns: SavedCampaign[];
  /** the open campaign's file, and when it was last written */
  file: string;
  saved: number;
  error: string;
}

export const useDisk = create<DiskState>(() => ({ folder: null, campaigns: [], file: '', saved: 0, error: '' }));

const BASE = '/api/campaigns';
const POST = { method: 'POST', headers: { 'x-augury': '1', 'content-type': 'application/json' } } as const;

type Fetch = typeof fetch;

/** The campaigns saved on this computer, or null when nothing is saving them (an older server, or none). */
export async function listSaved(f: Fetch = fetch): Promise<{ folder: string; campaigns: SavedCampaign[] } | null> {
  // A website copy has no helper to save files, so don't go asking the host for one.
  if (hosted()) return null;
  try {
    const res = await f(BASE);
    if (!res.ok) return null;
    const j = (await res.json()) as { folder?: unknown; campaigns?: unknown };
    if (typeof j.folder !== 'string' || !Array.isArray(j.campaigns)) return null;
    return { folder: j.folder, campaigns: j.campaigns as SavedCampaign[] };
  } catch {
    return null;
  }
}

/** Reads one saved campaign back, checked the same way as a backup file. */
export async function openSaved(file: string, f: Fetch = fetch): Promise<Campaign | null> {
  try {
    const res = await f(`${BASE}/file?name=${encodeURIComponent(file)}`);
    if (!res.ok) return null;
    return readCampaign(await res.json());
  } catch {
    return null;
  }
}

/** Opens the folder in File Explorer. */
export async function revealFolder(f: Fetch = fetch): Promise<boolean> {
  try {
    return (await f(`${BASE}/reveal`, { ...POST, body: '{}' })).ok;
  } catch {
    return false;
  }
}

export interface AutosaveSource {
  campaign: () => Campaign;
  /** calls back whenever the campaign changes; returns the way to stop */
  subscribe: (changed: () => void) => () => void;
}

export interface AutosaveOptions {
  /** how long after the last change to write, ms */
  delay?: number;
  /** how long to wait before trying again after a failed write, ms */
  retry?: number;
  fetch?: Fetch;
}

/**
 * Writes the campaign to disk a moment after each change, one write at a time. A campaign with
 * nothing in it is never written, so a fresh start can't land on top of a real file. Returns the
 * way to stop.
 */
export function createAutosave(source: AutosaveSource, options: AutosaveOptions = {}): () => void {
  const { delay = 800, retry = 15_000 } = options;
  const f = options.fetch ?? ((...a: Parameters<Fetch>) => fetch(...a));
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let again = false;
  let stopped = false;
  let written: Campaign | null = null;

  const schedule = (ms = delay) => {
    clearTimeout(timer);
    timer = setTimeout(() => void write(), ms);
  };

  async function write(closing = false) {
    clearTimeout(timer);
    timer = undefined;
    if (stopped && !closing) return;
    const { folder } = useDisk.getState();
    if (folder === false) return;
    if (folder === null) return schedule();
    const c = source.campaign();
    if (c === written || isEmpty(c)) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    const body = JSON.stringify({ campaign: c });
    try {
      // A page that's closing only gets to finish small requests; a big campaign is sent the usual way and may not make it.
      const res = await f(BASE, { ...POST, body, keepalive: closing && body.length < 60_000 });
      const j = (await res.json().catch(() => ({}))) as Partial<SavedCampaign> & { error?: string };
      if (!res.ok) throw new Error(j.error ?? `The app’s server answered ${res.status}.`);
      written = c;
      const saved: SavedCampaign = { file: j.file ?? '', name: c.name, points: c.points.length, saved: j.saved ?? Date.now() };
      useDisk.setState((s) => ({
        file: saved.file,
        saved: saved.saved,
        error: '',
        campaigns: [saved, ...s.campaigns.filter((x) => x.file !== saved.file)],
      }));
    } catch (e) {
      useDisk.setState({ error: e instanceof Error ? e.message : 'The app’s server didn’t answer.' });
      if (!stopped) schedule(retry);
    } finally {
      busy = false;
      if (again && !stopped) {
        again = false;
        schedule();
      }
    }
  }

  void listSaved(f).then((found) => {
    if (stopped) return;
    if (!found) return useDisk.setState({ folder: false });
    useDisk.setState({ folder: found.folder, campaigns: found.campaigns });
    // The campaign already in the app isn't on disk yet: write it now rather than at the next change.
    const c = source.campaign();
    if (!found.campaigns.some((s) => s.name === c.name)) schedule(0);
  });

  const unsubscribe = source.subscribe(() => schedule());
  const flush = () => {
    if (timer !== undefined) void write(true);
  };
  const onHidden = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
    unsubscribe();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
    }
  };
}

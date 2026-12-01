import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * What the TV shows. The TV is a second window (`#player`) on the same computer, so the DM's
 * window writes here and the TV picks the change up from the browser's storage event. Nothing
 * reaches the TV unless the DM sends it, so a secret can't leak by accident.
 *
 * Pictures are too big for that storage, so they live in the browser's database (IndexedDB),
 * and only their id goes through here.
 */
export type Shown =
  | {
      kind: 'text';
      style: 'read' | 'handout';
      title: string;
      text: string;
      at: number;
    }
  | { kind: 'picture'; title: string; picture: string; at: number };

interface ScreenState {
  shown: Shown | null;
}

export const useScreen = create<ScreenState>()(
  persist((): ScreenState => ({ shown: null }), {
    name: 'augury-screen',
    version: 1,
  }),
);

export function showText(text: string, title = '', style: 'read' | 'handout' = 'read'): void {
  const t = text.trim();
  if (t)
    useScreen.setState({
      shown: {
        kind: 'text',
        style,
        title: title.trim(),
        text: t,
        at: Date.now(),
      },
    });
}

export function showPicture(picture: string, title = ''): void {
  useScreen.setState({
    shown: { kind: 'picture', picture, title: title.trim(), at: Date.now() },
  });
}

export function clearScreen(): void {
  useScreen.setState({ shown: null });
}

/** True when this exact text is what the TV is showing. */
export const isShowing = (shown: Shown | null, text: string): boolean => shown?.kind === 'text' && shown.text === text.trim();

// ---------------------------------------------------------------- pictures

export interface Picture {
  id: string;
  name: string;
  added: number;
  blob: Blob;
}

const DB = 'augury-pictures';
const STORE = 'pictures';
/** How many pictures are kept. Adding one more drops the oldest. */
export const KEEP_PICTURES = 40;
/** Bigger than this is almost certainly a mistake, not a handout. */
export const MAX_PICTURE = 40 * 1024 * 1024;

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise<T | undefined>((resolve, reject) => {
        const tx = d.transaction(STORE, mode);
        const req = work(tx.objectStore(STORE));
        tx.oncomplete = () => {
          d.close();
          resolve(req ? req.result : undefined);
        };
        tx.onerror = () => {
          d.close();
          reject(tx.error);
        };
      }),
  );
}

/** Every stored picture, newest first. */
export async function listPictures(): Promise<Picture[]> {
  const all = (await run<Picture[]>('readonly', (s) => s.getAll() as IDBRequest<Picture[]>)) ?? [];
  return all.sort((a, b) => b.added - a.added);
}

export async function getPicture(id: string): Promise<Blob | null> {
  const p = await run<Picture>('readonly', (s) => s.get(id) as IDBRequest<Picture>);
  return p?.blob ?? null;
}

/** Keeps a picture for showing, and drops the oldest ones past the limit. */
export async function addPicture(blob: Blob, name: string): Promise<Picture> {
  if (!blob.type.startsWith('image/')) throw new Error('That isn’t a picture. Try a JPG, PNG, GIF or WebP file.');
  if (blob.size > MAX_PICTURE) throw new Error('That picture is over 40 MB. Try a smaller copy of it.');
  const p: Picture = {
    id: Math.random().toString(36).slice(2, 12),
    name: name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80),
    added: Date.now(),
    blob,
  };
  await run('readwrite', (s) => s.put(p));
  const extra = (await listPictures()).slice(KEEP_PICTURES);
  for (const old of extra) await removePicture(old.id);
  return p;
}

export async function removePicture(id: string): Promise<void> {
  await run('readwrite', (s) => s.delete(id));
}

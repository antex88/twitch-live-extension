/**
 * Saját hangok tára. A fájlok a bővítmény saját IndexedDB-jében vannak, így a
 * beállítások oldal és a hangot lejátszó offscreen dokumentum is eléri őket
 * (azonos chrome-extension:// eredet). Sehova nem töltjük fel őket.
 */

export const MAX_SOUND_BYTES = 5 * 1024 * 1024;
export const MAX_SOUNDS = 30;
const ACCEPTED_EXTENSIONS = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|webm)$/i;

export interface SoundInfo {
  id: string;
  name: string;
  type: string;
  size: number;
  addedAt: number;
}

export interface StoredSound extends SoundInfo {
  blob: Blob;
}

/** Tároló-absztrakció: élesben IndexedDB, tesztben memória. */
export interface SoundBackend {
  all(): Promise<StoredSound[]>;
  get(id: string): Promise<StoredSound | undefined>;
  put(sound: StoredSound): Promise<void>;
  delete(id: string): Promise<void>;
}

export class SoundValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SoundValidationError';
  }
}

export function validateSoundFile(file: { name: string; type: string; size: number }, count: number): void {
  if (count >= MAX_SOUNDS) {
    throw new SoundValidationError(`Legfeljebb ${MAX_SOUNDS} saját hang tárolható. Törölj egyet előbb.`);
  }
  const looksAudio = file.type.startsWith('audio/') || ACCEPTED_EXTENSIONS.test(file.name);
  if (!looksAudio) throw new SoundValidationError(`„${file.name}” nem hangfájl.`);
  if (file.size <= 0) throw new SoundValidationError(`„${file.name}” üres fájl.`);
  if (file.size > MAX_SOUND_BYTES) {
    throw new SoundValidationError(`„${file.name}” túl nagy (max. ${MAX_SOUND_BYTES / 1024 / 1024} MB).`);
  }
}

/** Megjelenítendő név: a fájlnév kiterjesztés nélkül, rövidítve. */
export function soundNameFrom(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  return (base || 'Saját hang').slice(0, 60);
}

export function createSoundLibrary(backend: SoundBackend, newId: () => string = () => crypto.randomUUID()) {
  return {
    async list(): Promise<SoundInfo[]> {
      const all = await backend.all();
      return all
        .map(({ blob: _blob, ...info }) => info)
        .sort((a, b) => a.addedAt - b.addedAt);
    },
    async add(file: File | (Blob & { name: string })): Promise<SoundInfo> {
      const count = (await backend.all()).length;
      validateSoundFile(file, count);
      const sound: StoredSound = {
        id: `custom:${newId()}`,
        name: soundNameFrom(file.name),
        type: file.type || 'audio/mpeg',
        size: file.size,
        addedAt: Date.now(),
        blob: file,
      };
      await backend.put(sound);
      const { blob: _blob, ...info } = sound;
      return info;
    },
    async rename(id: string, name: string): Promise<void> {
      const sound = await backend.get(id);
      const clean = name.trim().slice(0, 60);
      if (sound && clean) await backend.put({ ...sound, name: clean });
    },
    async remove(id: string): Promise<void> {
      await backend.delete(id);
    },
    async blob(id: string): Promise<Blob | null> {
      return (await backend.get(id))?.blob ?? null;
    },
  };
}

export type SoundLibrary = ReturnType<typeof createSoundLibrary>;

export function createMemoryBackend(): SoundBackend {
  const map = new Map<string, StoredSound>();
  return {
    all: async () => [...map.values()],
    get: async (id) => map.get(id),
    put: async (sound) => void map.set(sound.id, sound),
    delete: async (id) => void map.delete(id),
  };
}

const DB_NAME = 'twitch-live-sounds';
const STORE = 'sounds';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const request = work(tx.objectStore(STORE));
        tx.oncomplete = () => {
          db.close();
          resolve(request.result as T);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? request.error);
        };
      }),
  );
}

export function createIndexedDbBackend(): SoundBackend {
  return {
    all: () => run<StoredSound[]>('readonly', (s) => s.getAll()),
    get: (id) => run<StoredSound | undefined>('readonly', (s) => s.get(id)),
    put: (sound) => run<void>('readwrite', (s) => s.put(sound)),
    delete: (id) => run<void>('readwrite', (s) => s.delete(id)),
  };
}

let shared: SoundLibrary | null = null;

/** A bővítmény saját hangtára (IndexedDB). */
export function getSoundLibrary(): SoundLibrary {
  shared ??= createSoundLibrary(createIndexedDbBackend());
  return shared;
}

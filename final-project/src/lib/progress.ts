export type StepStatus = 'not_started' | 'in_progress' | 'done';

export interface StepProgress {
  key: string;
  modelSlug: string;
  stepSlug: string;
  status: StepStatus;
  code: string;
  updatedAt: number;
}

export type StepProgressInput = Pick<StepProgress, 'modelSlug' | 'stepSlug' | 'status' | 'code'> & {
  updatedAt?: number;
};

const DB_NAME = 'tensorwren-progress';
const STORE = 'steps';
const LS_KEY = 'tensorwren-progress-v1';
const GUEST_SCOPE = 'guest';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let storageScope = GUEST_SCOPE;

function logicalKey(modelSlug: string, stepSlug: string): string {
  return `${modelSlug}/${stepSlug}`;
}

function storageKey(scope: string, modelSlug: string, stepSlug: string): string {
  const logical = logicalKey(modelSlug, stepSlug);
  return scope === GUEST_SCOPE ? logical : `${scope}::${logical}`;
}

function inScope(key: string, scope: string): boolean {
  return scope === GUEST_SCOPE ? !key.includes('::') : key.startsWith(`${scope}::`);
}

function normalize(record: StepProgress): StepProgress {
  return { ...record, key: logicalKey(record.modelSlug, record.stepSlug) };
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE)) {
            request.result.createObjectStore(STORE, { keyPath: 'key' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function readLocal(): Record<string, StepProgress> {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, StepProgress>) : {};
  } catch {
    return {};
  }
}

function writeLocal(record: StepProgress) {
  try {
    const all = readLocal();
    all[record.key] = record;
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch {
    /* storage can be unavailable or full; progress stays in memory for this session */
  }
}

function readDb(key: string): Promise<StepProgress | undefined> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve(undefined);
          return;
        }
        try {
          const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
          request.onsuccess = () => resolve(request.result as StepProgress | undefined);
          request.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      }),
  );
}

function readDbAll(): Promise<StepProgress[]> {
  return openDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve([]);
          return;
        }
        try {
          const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
          request.onsuccess = () => resolve(request.result as StepProgress[]);
          request.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      }),
  );
}

async function persistRecord(record: StepProgress): Promise<void> {
  writeLocal(record);
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function readAllRaw(): Promise<Record<string, StepProgress>> {
  const out: Record<string, StepProgress> = { ...readLocal() };
  for (const record of await readDbAll()) out[record.key] = record;
  return out;
}

function emitChange(record?: StepProgress) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('tensorwren-progress', { detail: record }));
}

export async function getStepProgress(
  modelSlug: string,
  stepSlug: string,
): Promise<StepProgress | null> {
  const key = storageKey(storageScope, modelSlug, stepSlug);
  const record = (await readDb(key)) ?? readLocal()[key] ?? null;
  return record ? normalize(record) : null;
}

export async function getAllProgress(): Promise<Record<string, StepProgress>> {
  const raw = await readAllRaw();
  const out: Record<string, StepProgress> = {};
  for (const [key, record] of Object.entries(raw)) {
    if (inScope(key, storageScope)) out[logicalKey(record.modelSlug, record.stepSlug)] = normalize(record);
  }
  return out;
}

export async function saveStepProgress(input: StepProgressInput): Promise<StepProgress> {
  const record: StepProgress = {
    key: storageKey(storageScope, input.modelSlug, input.stepSlug),
    modelSlug: input.modelSlug,
    stepSlug: input.stepSlug,
    status: input.status,
    code: input.code,
    updatedAt: input.updatedAt ?? Date.now(),
  };
  await persistRecord(record);
  emitChange(normalize(record));
  return normalize(record);
}

async function mergeScope(source: string, target: string): Promise<void> {
  const raw = await readAllRaw();
  for (const record of Object.values(raw)) {
    if (!inScope(record.key, source)) continue;
    const targetKey = storageKey(target, record.modelSlug, record.stepSlug);
    const existing = raw[targetKey];
    if (existing && existing.updatedAt > record.updatedAt) continue;
    await persistRecord({ ...record, key: targetKey });
  }
}

export async function setProgressScope(userId: string | null): Promise<void> {
  const next = userId || GUEST_SCOPE;
  if (next === storageScope) return;
  const prev = storageScope;
  storageScope = next;
  // Merge guest work into the signed-in account so sign-in never wipes local progress.
  if (next !== GUEST_SCOPE && prev === GUEST_SCOPE) await mergeScope(GUEST_SCOPE, next);
  emitChange();
}

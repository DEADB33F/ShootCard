import type { CardDraft, ReleasedBySeasonMap, SavedTemplate } from '../types/card';

export const STORAGE_KEYS = {
  DRAFT: 'cardpress_current_draft_v1',
  TEMPLATES: 'cardpress_saved_templates_v1',
  EDITING_ID: 'cardpress_editing_saved_id_v1',
  CUSTOM_WATERMARKS: 'cardpress_custom_watermarks_v1',
  WATERMARK_UI: 'cardpress_watermark_ui_v1',
  RELEASED_BIRDS: 'cardpress_released_birds_v1',
  SEASON_APPEARANCE: 'cardpress_season_appearance_v1',
} as const;

const DB_NAME = 'gamecard_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return undefined;
      return JSON.parse(raw) as T;
    } catch {
      return undefined;
    }
  }

  return new Promise<T | undefined>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
}

export async function idbSet<T>(key: string, value: T): Promise<boolean> {
  const db = await openDatabase();
  if (!db) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function idbDelete(key: string): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore
    }
    return;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Reads a key from IndexedDB, transparently migrating any legacy value stored
 * in localStorage on first run (and clearing the legacy copy once safely stored).
 */
export async function loadWithMigration<T>(
  key: string,
  parseLegacy?: (raw: string) => T | undefined
): Promise<T | undefined> {
  const existing = await idbGet<T>(key);
  if (existing !== undefined) return existing;

  if (typeof localStorage === 'undefined') return undefined;

  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return undefined;
  }
  if (raw === null) return undefined;

  let parsed: T | undefined;
  try {
    parsed = parseLegacy ? parseLegacy(raw) : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
  if (parsed === undefined) return undefined;

  const saved = await idbSet(key, parsed);
  if (saved && isIndexedDbAvailable()) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }
  return parsed;
}

export interface GameCardBackupPayload {
  app: 'GameCard';
  version: 1;
  exportedAt: string;
  includesUploadedImages: false;
  currentDraft: CardDraft | null;
  savedTemplates: SavedTemplate[];
  releasedBySeason?: ReleasedBySeasonMap;
}

function isUploadedDataUrl(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().startsWith('data:');
}

/**
 * Returns a copy of a card draft with any uploaded base64 watermark images removed
 * while keeping built-in sketch paths (e.g. "./watermarks/...") intact.
 */
export function stripUploadedImagesFromDraft(draft: CardDraft): CardDraft {
  return {
    ...draft,
    leftWatermarkDataUrl: isUploadedDataUrl(draft.leftWatermarkDataUrl)
      ? null
      : draft.leftWatermarkDataUrl,
    rightWatermarkDataUrl: isUploadedDataUrl(draft.rightWatermarkDataUrl)
      ? null
      : draft.rightWatermarkDataUrl,
  };
}

export function sanitizeReleasedBySeason(input: unknown): ReleasedBySeasonMap {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const result: ReleasedBySeasonMap = {};
  for (const [seasonKey, entries] of Object.entries(input as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue;
    const cleaned = entries
      .filter(
        (item): item is { id: string; name: string; quantity: string } =>
          Boolean(item) && typeof item === 'object'
      )
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id.trim() ? item.id : `rel-${seasonKey}-${idx}`,
        name: typeof item.name === 'string' ? item.name : '',
        quantity:
          typeof item.quantity === 'string'
            ? item.quantity
            : typeof item.quantity === 'number'
              ? String(item.quantity)
              : '',
      }));
    result[seasonKey] = cleaned;
  }
  return result;
}

export function buildBackupPayload(
  currentDraft: CardDraft,
  savedTemplates: SavedTemplate[],
  releasedBySeason?: ReleasedBySeasonMap
): GameCardBackupPayload {
  return {
    app: 'GameCard',
    version: 1,
    exportedAt: new Date().toISOString(),
    includesUploadedImages: false,
    currentDraft: stripUploadedImagesFromDraft(currentDraft),
    savedTemplates: savedTemplates.map((tpl) => ({
      ...tpl,
      draft: stripUploadedImagesFromDraft(tpl.draft),
    })),
    ...(releasedBySeason && Object.keys(releasedBySeason).length > 0
      ? { releasedBySeason }
      : {}),
  };
}

export function parseBackupJson(rawText: string): GameCardBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file format is invalid.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.savedTemplates)) {
    throw new Error('Backup file is missing saved shoot days data.');
  }

  const validTemplates = obj.savedTemplates.filter(
    (item): item is SavedTemplate =>
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as SavedTemplate).id === 'string' &&
      Boolean((item as SavedTemplate).draft) &&
      typeof (item as SavedTemplate).draft === 'object' &&
      Array.isArray((item as SavedTemplate).draft.quarryItems)
  );

  const hasValidDraft =
    Boolean(obj.currentDraft) &&
    typeof obj.currentDraft === 'object' &&
    Array.isArray((obj.currentDraft as CardDraft).quarryItems);

  const releasedBySeason =
    obj.releasedBySeason !== undefined
      ? sanitizeReleasedBySeason(obj.releasedBySeason)
      : undefined;

  return {
    app: 'GameCard',
    version: 1,
    exportedAt:
      typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    includesUploadedImages: false,
    currentDraft: hasValidDraft ? (obj.currentDraft as CardDraft) : null,
    savedTemplates: validTemplates,
    ...(releasedBySeason ? { releasedBySeason } : {}),
  };
}

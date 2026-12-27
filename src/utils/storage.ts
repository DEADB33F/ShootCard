import type {
  ReleasedBySeasonMap,
  ShootDayDraft,
  ShootDayRecord,
} from '../types/gamebook';
import { sanitizeShootDayDraft, sanitizeShootDayRecords } from './gamebookLogic';

export const STORAGE_KEYS = {
  DRAFT: 'gamebook_current_draft_v1',
  SHOOT_DAYS: 'gamebook_shoot_days_v1',
  EDITING_ID: 'gamebook_editing_day_id_v1',
  ACTIVE_SEASON: 'gamebook_active_season_v1',
  CUSTOM_WATERMARKS: 'gamebook_custom_watermarks_v1',
  WATERMARK_UI: 'gamebook_watermark_ui_v1',
  RELEASED_BIRDS: 'gamebook_released_birds_v1',
  SEASON_APPEARANCE: 'gamebook_season_appearance_v1',
  APP_DEFAULTS: 'gamebook_app_defaults_v1',
  THEME_MODE: 'gamebook_theme_mode_v1',
} as const;

export const LEGACY_STORAGE_KEYS: Record<string, string> = {
  [STORAGE_KEYS.DRAFT]: 'cardpress_current_draft_v1',
  [STORAGE_KEYS.SHOOT_DAYS]: 'cardpress_saved_templates_v1',
  [STORAGE_KEYS.EDITING_ID]: 'cardpress_editing_saved_id_v1',
  [STORAGE_KEYS.CUSTOM_WATERMARKS]: 'cardpress_custom_watermarks_v1',
  [STORAGE_KEYS.WATERMARK_UI]: 'cardpress_watermark_ui_v1',
  [STORAGE_KEYS.RELEASED_BIRDS]: 'cardpress_released_birds_v1',
  [STORAGE_KEYS.SEASON_APPEARANCE]: 'cardpress_season_appearance_v1',
};

const DB_NAME = 'gamebook_db_v1';
const LEGACY_DB_NAME = 'gamecard_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;
let legacyDbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openNamedDatabase(name: string): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  return new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(name, DB_VERSION);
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
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = openNamedDatabase(DB_NAME);
  }
  return dbPromise;
}

function openLegacyDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (!legacyDbPromise) {
    legacyDbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        // Avoid creating legacy DB if it never existed by checking databases() when available
        if (typeof window.indexedDB.databases === 'function') {
          window.indexedDB
            .databases()
            .then((dbs) => {
              const exists = dbs.some((d) => d.name === LEGACY_DB_NAME);
              if (!exists) {
                resolve(null);
                return;
              }
              openNamedDatabase(LEGACY_DB_NAME).then(resolve, () => resolve(null));
            })
            .catch(() => resolve(null));
        } else {
          openNamedDatabase(LEGACY_DB_NAME).then(resolve, () => resolve(null));
        }
      } catch {
        resolve(null);
      }
    });
  }
  return legacyDbPromise;
}

async function idbGetFrom(db: IDBDatabase | null, key: string): Promise<unknown> {
  if (!db) return undefined;
  return new Promise<unknown>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(undefined);
    } catch {
      resolve(undefined);
    }
  });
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
  return (await idbGetFrom(db, key)) as T | undefined;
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
 * Reads a key from GameBook IndexedDB, transparently migrating legacy values
 * from either `gamecard_db_v1` IndexedDB (`cardpress_*` keys) or localStorage.
 */
export async function loadWithMigration<T>(
  key: string,
  parseLegacy?: (raw: string) => T | undefined
): Promise<T | undefined> {
  const existing = await idbGet<T>(key);
  if (existing !== undefined) return existing;

  // 1. Check legacy GameCard IndexedDB under legacy key name
  const legacyKey = LEGACY_STORAGE_KEYS[key];
  if (legacyKey) {
    const legacyDb = await openLegacyDatabase();
    const fromLegacyDb = await idbGetFrom(legacyDb, legacyKey);
    if (fromLegacyDb !== undefined) {
      await idbSet(key, fromLegacyDb as T);
      return fromLegacyDb as T;
    }
  }

  // 2. Check localStorage under new key or legacy key
  if (typeof localStorage === 'undefined') return undefined;

  const candidateKeys = legacyKey ? [key, legacyKey] : [key];
  for (const candidate of candidateKeys) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(candidate);
    } catch {
      continue;
    }
    if (raw === null) continue;

    let parsed: T | undefined;
    try {
      parsed = parseLegacy ? parseLegacy(raw) : (JSON.parse(raw) as T);
    } catch {
      continue;
    }
    if (parsed === undefined) continue;

    const saved = await idbSet(key, parsed);
    if (saved && isIndexedDbAvailable()) {
      try {
        localStorage.removeItem(candidate);
      } catch {
        // Ignore
      }
    }
    return parsed;
  }

  return undefined;
}

export interface GameBookBackupPayload {
  app: 'GameBook';
  version: 2;
  exportedAt: string;
  includesUploadedImages: false;
  activeSeasonLabel?: string;
  currentDraft: ShootDayDraft | null;
  shootDays: ShootDayRecord[];
  releasedBySeason?: ReleasedBySeasonMap;
}

function isUploadedDataUrl(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().startsWith('data:');
}

export function stripUploadedImagesFromDraft(draft: ShootDayDraft): ShootDayDraft {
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
  currentDraft: ShootDayDraft,
  shootDays: ShootDayRecord[],
  releasedBySeason?: ReleasedBySeasonMap,
  activeSeasonLabel?: string
): GameBookBackupPayload {
  return {
    app: 'GameBook',
    version: 2,
    exportedAt: new Date().toISOString(),
    includesUploadedImages: false,
    ...(activeSeasonLabel ? { activeSeasonLabel } : {}),
    currentDraft: stripUploadedImagesFromDraft(currentDraft),
    shootDays: shootDays.map((day) => ({
      ...day,
      draft: stripUploadedImagesFromDraft(day.draft),
    })),
    ...(releasedBySeason && Object.keys(releasedBySeason).length > 0
      ? { releasedBySeason }
      : {}),
  };
}

/**
 * Parses both current GameBook v2 backups and legacy GameCard v1 backups.
 */
export function parseBackupJson(rawText: string): GameBookBackupPayload {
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
  const rawRecords = Array.isArray(obj.shootDays)
    ? obj.shootDays
    : Array.isArray(obj.savedTemplates)
      ? obj.savedTemplates
      : null;

  if (!rawRecords) {
    throw new Error('Backup file is missing shoot days data.');
  }

  const shootDays = sanitizeShootDayRecords(rawRecords);

  const hasValidDraft =
    Boolean(obj.currentDraft) &&
    typeof obj.currentDraft === 'object' &&
    Array.isArray((obj.currentDraft as Record<string, unknown>).quarryItems);

  const releasedBySeason =
    obj.releasedBySeason !== undefined
      ? sanitizeReleasedBySeason(obj.releasedBySeason)
      : undefined;

  return {
    app: 'GameBook',
    version: 2,
    exportedAt:
      typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    includesUploadedImages: false,
    ...(typeof obj.activeSeasonLabel === 'string' && obj.activeSeasonLabel.trim()
      ? { activeSeasonLabel: obj.activeSeasonLabel.trim() }
      : {}),
    currentDraft: hasValidDraft ? sanitizeShootDayDraft(obj.currentDraft) : null,
    shootDays,
    ...(releasedBySeason ? { releasedBySeason } : {}),
  };
}

import type {
  RegularGunsBySeasonMap,
  ReleasedBySeasonMap,
  ShootDayDraft,
  ShootDayRecord,
} from '../types/gamebook';
import {
  parseGunsList,
  sanitizeShootDayDraft,
  sanitizeShootDayRecords,
} from './gamebookLogic';

export const STORAGE_KEYS = {
  DRAFT: 'gamebook_current_draft_v1',
  SHOOT_DAYS: 'gamebook_shoot_days_v1',
  EDITING_ID: 'gamebook_editing_day_id_v1',
  ACTIVE_SEASON: 'gamebook_active_season_v1',
  CUSTOM_WATERMARKS: 'gamebook_custom_watermarks_v1',
  WATERMARK_UI: 'gamebook_watermark_ui_v1',
  RELEASED_BIRDS: 'gamebook_released_birds_v1',
  REGULAR_GUNS: 'gamebook_regular_guns_v1',
  SEASON_APPEARANCE: 'gamebook_season_appearance_v1',
  THEME_MODE: 'gamebook_theme_mode_v1',
  TUTORIAL_STATUS: 'gamebook_tutorial_status_v1',
  DRIVE_AUTO_SYNC: 'gamebook_drive_auto_sync_v1',
  DRIVE_LAST_SYNCED_AT: 'gamebook_drive_last_synced_at_v1',
  DRIVE_LAST_FILE_ID: 'gamebook_drive_last_file_id_v1',
  VIEWER_CACHE: 'gamebook_viewer_cache_v1',
  VIEWER_CONFIG: 'gamebook_viewer_config_v1',
} as const;

const DB_NAME = 'gamebook_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (!dbPromise) {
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
  }
  return dbPromise;
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDatabase();
  if (!db) return undefined;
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
  if (!db) return false;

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
  if (!db) return;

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

export interface GameBookBackupPayload {
  app: 'GameBook';
  version: 2;
  exportedAt: string;
  includesUploadedImages: false;
  activeSeasonLabel?: string;
  currentDraft: ShootDayDraft | null;
  shootDays: ShootDayRecord[];
  releasedBySeason?: ReleasedBySeasonMap;
  regularGunsBySeason?: RegularGunsBySeasonMap;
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

export function sanitizeRegularGunsBySeason(input: unknown): RegularGunsBySeasonMap {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const result: RegularGunsBySeasonMap = {};
  for (const [seasonKey, entries] of Object.entries(input as Record<string, unknown>)) {
    if (!Array.isArray(entries)) continue;
    const raw = entries
      .filter((item): item is string => typeof item === 'string')
      .join('\n');
    const cleaned = parseGunsList(raw);
    if (cleaned.length > 0) {
      result[seasonKey] = cleaned;
    }
  }
  return result;
}

export function buildBackupPayload(
  currentDraft: ShootDayDraft,
  shootDays: ShootDayRecord[],
  releasedBySeason?: ReleasedBySeasonMap,
  activeSeasonLabel?: string,
  regularGunsBySeason?: RegularGunsBySeasonMap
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
    ...(regularGunsBySeason && Object.keys(regularGunsBySeason).length > 0
      ? { regularGunsBySeason }
      : {}),
  };
}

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
  if (!Array.isArray(obj.shootDays)) {
    throw new Error('Backup file is missing shoot days data.');
  }

  const shootDays = sanitizeShootDayRecords(obj.shootDays);

  const hasValidDraft =
    Boolean(obj.currentDraft) &&
    typeof obj.currentDraft === 'object' &&
    Array.isArray((obj.currentDraft as Record<string, unknown>).quarryItems);

  const releasedBySeason =
    obj.releasedBySeason !== undefined
      ? sanitizeReleasedBySeason(obj.releasedBySeason)
      : undefined;

  const regularGunsBySeason =
    obj.regularGunsBySeason !== undefined
      ? sanitizeRegularGunsBySeason(obj.regularGunsBySeason)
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
    ...(regularGunsBySeason ? { regularGunsBySeason } : {}),
  };
}

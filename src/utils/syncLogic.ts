import type {
  RegularGunsBySeasonMap,
  ReleasedBySeasonMap,
  ShootDayRecord,
} from '../types/gamebook';
import {
  getDateMatchKey,
  getRecordSeasonLabel,
  parseGunsList,
} from './gamebookLogic';

export interface SyncConflictPair {
  key: string;
  localDay: ShootDayRecord;
  remoteDay: ShootDayRecord;
}

export interface RemoteMergeAnalysis {
  newRemoteDays: ShootDayRecord[];
  conflicts: SyncConflictPair[];
  unchangedCount: number;
}

/**
 * Extracts a Google Drive file ID from a share URL, open URL, direct download URL,
 * or raw file ID string. Returns null when the input does not contain a valid ID.
 */
export function parseGoogleDriveFileId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // Pattern 1: https://drive.google.com/file/d/<FILE_ID>/view...
  const filePathMatch = /\/file\/d\/([a-zA-Z0-9_-]{10,})/.exec(trimmed);
  if (filePathMatch?.[1]) return filePathMatch[1];

  // Pattern 2: https://drive.google.com/open?id=<FILE_ID> or uc?export=download&id=<FILE_ID>
  try {
    const parsedUrl = new URL(trimmed);
    const idParam = parsedUrl.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_-]{10,}$/.test(idParam)) {
      return idParam;
    }
    const pathIdMatch = /\/d\/([a-zA-Z0-9_-]{10,})/.exec(parsedUrl.pathname);
    if (pathIdMatch?.[1]) return pathIdMatch[1];
  } catch {
    // Not a full URL — fall through to raw ID check
  }

  // Pattern 3: Raw Google Drive file ID pasted directly
  if (/^[a-zA-Z0-9_-]{15,120}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function buildGoogleDriveShareUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/view?usp=sharing`;
}

/**
 * Conflict matching rule confirmed by user: same normalized shoot date AND season name.
 */
export function getDaySyncMatchKey(record: ShootDayRecord): string | null {
  const dateKey = getDateMatchKey(record.draft.shootDate);
  const seasonKey = getRecordSeasonLabel(record).trim().toLowerCase();
  if (!dateKey || !seasonKey) return null;
  return `${dateKey}::${seasonKey}`;
}

/**
 * Builds a canonical content signature ignoring local-only watermark images
 * and locale-formatted `updatedAt` strings so identical synced entries never
 * produce false conflicts across devices.
 */
export function getDaySyncContentSignature(record: ShootDayRecord): string {
  const dateKey = getDateMatchKey(record.draft.shootDate) ?? '';
  const seasonKey = getRecordSeasonLabel(record).trim().toLowerCase();
  const quarryNormalized = (record.draft.quarryItems ?? [])
    .map((q) => ({
      name: q.name.trim().toLowerCase(),
      quantity: String(q.quantity ?? '').trim(),
      note: String(q.note ?? '').trim(),
    }))
    .filter((q) => q.name.length > 0 || q.quantity.length > 0 || q.note.length > 0);

  const gunsNormalized = parseGunsList(record.draft.gunsListRaw ?? '').map((g) =>
    g.trim().toLowerCase()
  );

  return JSON.stringify({
    dateKey,
    seasonKey,
    dayDetails: record.draft.dayDetails.trim(),
    dayNotes: record.draft.dayNotes.trim(),
    shotCount: String(record.draft.shotCount ?? '').trim(),
    showShotAverage: Boolean(record.draft.showShotAverage),
    gunsHeader: record.draft.gunsHeader.trim(),
    guns: gunsNormalized,
    quarry: quarryNormalized,
  });
}

export function areDaysSyncEquivalent(a: ShootDayRecord, b: ShootDayRecord): boolean {
  return getDaySyncContentSignature(a) === getDaySyncContentSignature(b);
}

/**
 * Finds remote days that share the same shoot date + season name as `candidate`
 * (excluding a matching `excludeId` when overwriting an existing entry).
 */
export function findRemoteMatchesForDay(
  remoteDays: ShootDayRecord[],
  candidate: ShootDayRecord,
  excludeId?: string | null
): ShootDayRecord[] {
  const targetKey = getDaySyncMatchKey(candidate);
  if (!targetKey) return [];
  return remoteDays.filter(
    (day) => day.id !== excludeId && getDaySyncMatchKey(day) === targetKey
  );
}

/**
 * Compares local and remote shoot day arrays for startup/reconnect merge:
 * - Days present only on remote (no matching ID and no matching date+season) are silently merged.
 * - Days matching by ID or by date+season with differing content become conflicts for review.
 */
export function diffRemoteVsLocalDays(
  localDays: ShootDayRecord[],
  remoteDays: ShootDayRecord[]
): RemoteMergeAnalysis {
  const localById = new Map<string, ShootDayRecord>();
  const localByMatchKey = new Map<string, ShootDayRecord[]>();

  for (const day of localDays) {
    localById.set(day.id, day);
    const key = getDaySyncMatchKey(day);
    if (key) {
      const list = localByMatchKey.get(key) ?? [];
      list.push(day);
      localByMatchKey.set(key, list);
    }
  }

  const newRemoteDays: ShootDayRecord[] = [];
  const conflicts: SyncConflictPair[] = [];
  const conflictedLocalIds = new Set<string>();
  let unchangedCount = 0;

  for (const remoteDay of remoteDays) {
    const idMatch = localById.get(remoteDay.id);
    if (idMatch) {
      if (areDaysSyncEquivalent(idMatch, remoteDay)) {
        unchangedCount += 1;
      } else {
        conflictedLocalIds.add(idMatch.id);
        conflicts.push({
          key: `id:${remoteDay.id}`,
          localDay: idMatch,
          remoteDay,
        });
      }
      continue;
    }

    const matchKey = getDaySyncMatchKey(remoteDay);
    const keyMatches = matchKey ? (localByMatchKey.get(matchKey) ?? []) : [];
    const candidateLocal = keyMatches.find((d) => !conflictedLocalIds.has(d.id)) ?? keyMatches[0];

    if (!candidateLocal) {
      newRemoteDays.push(remoteDay);
      continue;
    }

    if (areDaysSyncEquivalent(candidateLocal, remoteDay)) {
      unchangedCount += 1;
    } else if (!conflictedLocalIds.has(candidateLocal.id)) {
      conflictedLocalIds.add(candidateLocal.id);
      conflicts.push({
        key: `match:${matchKey}:${remoteDay.id}`,
        localDay: candidateLocal,
        remoteDay,
      });
    } else {
      newRemoteDays.push(remoteDay);
    }
  }

  return { newRemoteDays, conflicts, unchangedCount };
}

/**
 * Returns shoot days from `remoteDays` whose IDs were not present in `knownDayIds`.
 * Edits to existing IDs and season-data changes do NOT appear here, keeping viewer alerts
 * focused strictly on newly added days.
 */
export function findNewlyAddedDays(
  knownDayIds: string[],
  remoteDays: ShootDayRecord[]
): ShootDayRecord[] {
  const known = new Set(knownDayIds);
  return remoteDays.filter((day) => !known.has(day.id));
}

export function mergeReleasedMaps(
  local: ReleasedBySeasonMap,
  remote: ReleasedBySeasonMap | undefined,
  prefer: 'local' | 'remote'
): ReleasedBySeasonMap {
  if (!remote) return { ...local };
  return prefer === 'local' ? { ...remote, ...local } : { ...local, ...remote };
}

export function mergeRegularGunsMaps(
  local: RegularGunsBySeasonMap,
  remote: RegularGunsBySeasonMap | undefined,
  prefer: 'local' | 'remote'
): RegularGunsBySeasonMap {
  if (!remote) return { ...local };
  return prefer === 'local' ? { ...remote, ...local } : { ...local, ...remote };
}

export function serializeSeasonDataFingerprint(
  releasedBySeason: ReleasedBySeasonMap,
  regularGunsBySeason: RegularGunsBySeasonMap,
  activeSeasonLabel: string
): string {
  const releasedSorted: Record<string, Array<{ name: string; quantity: string }>> = {};
  for (const key of Object.keys(releasedBySeason).sort()) {
    releasedSorted[key] = (releasedBySeason[key] ?? []).map((e) => ({
      name: e.name.trim(),
      quantity: String(e.quantity ?? '').trim(),
    }));
  }

  const gunsSorted: Record<string, string[]> = {};
  for (const key of Object.keys(regularGunsBySeason).sort()) {
    gunsSorted[key] = [...(regularGunsBySeason[key] ?? [])];
  }

  return JSON.stringify({
    activeSeasonLabel: activeSeasonLabel.trim(),
    released: releasedSorted,
    regularGuns: gunsSorted,
  });
}

export function formatSyncTimeAgo(iso?: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'just now';
  if (diffSec < 3600) {
    const mins = Math.max(1, Math.round(diffSec / 60));
    return `${mins}m ago`;
  }
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

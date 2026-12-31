import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type {
  RegularGunsBySeasonMap,
  ReleasedBySeasonMap,
  ShootDayDraft,
  ShootDayRecord,
} from '../types/gamebook';
import type {
  ConflictResolutionChoice,
} from '../components/SyncConflictModal';
import {
  DriveAuthError,
  type DriveBackupFileMeta,
  downloadGameBookDriveBackup,
  findGameBookDriveBackup,
  initDriveAuth,
  signInForGoogleDrive,
  signOutGoogleDrive,
  uploadGameBookDriveBackup,
} from '../utils/googleDrive';
import {
  buildBackupPayload,
  type GameBookBackupPayload,
  STORAGE_KEYS,
} from '../utils/storage';
import {
  diffRemoteVsLocalDays,
  findRemoteMatchesForDay,
  getDaySyncMatchKey,
  mergeRegularGunsMaps,
  mergeReleasedMaps,
  serializeSeasonDataFingerprint,
  type SyncConflictPair,
} from '../utils/syncLogic';

const SEASON_SYNC_DEBOUNCE_MS = 25000;

interface UseDriveSyncOptions {
  storageReady: boolean;
  shootDays: ShootDayRecord[];
  draft: ShootDayDraft;
  activeSeasonLabel: string;
  releasedBySeason: ReleasedBySeasonMap;
  regularGunsBySeason: RegularGunsBySeasonMap;
  onApplyShootDays: (updater: (prev: ShootDayRecord[]) => ShootDayRecord[]) => void;
  onApplyReleased: (updater: (prev: ReleasedBySeasonMap) => ReleasedBySeasonMap) => void;
  onApplyRegularGuns: (
    updater: (prev: RegularGunsBySeasonMap) => RegularGunsBySeasonMap
  ) => void;
  onLoadBackupIntoPending: (payload: GameBookBackupPayload) => void;
  onNotify: (message: string) => void;
}

export interface PendingRemoteNewDayConflict {
  draftRecord: ShootDayRecord;
  season: string;
  matches: ShootDayRecord[];
  remotePayload: GameBookBackupPayload;
  remoteFileId: string;
}

function readStoredAutoSync(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.DRIVE_AUTO_SYNC) === 'true';
  } catch {
    return false;
  }
}

function readStoredLastSyncedAt(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.DRIVE_LAST_SYNCED_AT);
  } catch {
    return null;
  }
}

export function useDriveSync({
  storageReady,
  shootDays,
  draft,
  activeSeasonLabel,
  releasedBySeason,
  regularGunsBySeason,
  onApplyShootDays,
  onApplyReleased,
  onApplyRegularGuns,
  onLoadBackupIntoPending,
  onNotify,
}: UseDriveSyncOptions) {
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveMeta, setDriveMeta] = useState<DriveBackupFileMeta | null>(null);
  const [isCheckingDrive, setIsCheckingDrive] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState<'save' | 'load' | 'auto' | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean>(readStoredAutoSync);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(readStoredLastSyncedAt);
  const [seasonDirty, setSeasonDirty] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [reconnectDismissed, setReconnectDismissed] = useState(false);

  // Startup merge conflict state
  const [startupConflicts, setStartupConflicts] = useState<SyncConflictPair[]>([]);
  const [startupNewMergedCount, setStartupNewMergedCount] = useState(0);
  const [pendingStartupRemote, setPendingStartupRemote] = useState<{
    fileId: string;
    payload: GameBookBackupPayload;
  } | null>(null);

  // Remote duplicate check when adding a new day
  const [pendingNewDayConflict, setPendingNewDayConflict] =
    useState<PendingRemoteNewDayConflict | null>(null);

  // Latest-state refs to avoid stale closures during async sync calls
  const shootDaysRef = useRef(shootDays);
  const draftRef = useRef(draft);
  const activeSeasonRef = useRef(activeSeasonLabel);
  const releasedRef = useRef(releasedBySeason);
  const regularGunsRef = useRef(regularGunsBySeason);
  const driveTokenRef = useRef(driveToken);
  const driveMetaRef = useRef(driveMeta);
  const autoSyncRef = useRef(autoSyncEnabled);
  const seasonDirtyRef = useRef(seasonDirty);
  const lastSeasonFingerprintRef = useRef<string | null>(null);
  const seasonDebounceTimerRef = useRef<number | null>(null);
  const hasCheckedThisTokenRef = useRef<string | null>(null);

  useEffect(() => {
    shootDaysRef.current = shootDays;
  }, [shootDays]);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  useEffect(() => {
    activeSeasonRef.current = activeSeasonLabel;
  }, [activeSeasonLabel]);
  useEffect(() => {
    releasedRef.current = releasedBySeason;
  }, [releasedBySeason]);
  useEffect(() => {
    regularGunsRef.current = regularGunsBySeason;
  }, [regularGunsBySeason]);
  useEffect(() => {
    driveTokenRef.current = driveToken;
  }, [driveToken]);
  useEffect(() => {
    driveMetaRef.current = driveMeta;
  }, [driveMeta]);
  useEffect(() => {
    autoSyncRef.current = autoSyncEnabled;
  }, [autoSyncEnabled]);
  useEffect(() => {
    seasonDirtyRef.current = seasonDirty;
  }, [seasonDirty]);

  const recordLastSynced = useCallback((iso: string, fileId?: string) => {
    setLastSyncedAt(iso);
    try {
      localStorage.setItem(STORAGE_KEYS.DRIVE_LAST_SYNCED_AT, iso);
      if (fileId) localStorage.setItem(STORAGE_KEYS.DRIVE_LAST_FILE_ID, fileId);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleAuthCleared = useCallback(() => {
    setDriveUser(null);
    setDriveToken(null);
    setDriveMeta(null);
    hasCheckedThisTokenRef.current = null;
  }, []);

  const handleError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof DriveAuthError) {
        handleAuthCleared();
      }
      setCloudError(err instanceof Error ? err.message : fallback);
    },
    [handleAuthCleared]
  );

  const refreshDriveMeta = useCallback(
    async (token: string): Promise<DriveBackupFileMeta | null> => {
      setIsCheckingDrive(true);
      try {
        const meta = await findGameBookDriveBackup(token);
        setDriveMeta(meta);
        return meta;
      } catch (err) {
        handleError(err, 'Unable to check Google Drive backup.');
        return null;
      } finally {
        setIsCheckingDrive(false);
      }
    },
    [handleError]
  );

  const checkAndMergeFromRemote = useCallback(
    async (tokenOverride?: string, silentIfUpToDate = true) => {
      const token = tokenOverride ?? driveTokenRef.current;
      if (!token) return;

      setCloudError(null);
      setIsSyncing('auto');
      try {
        const meta = await findGameBookDriveBackup(token);
        setDriveMeta(meta);
        if (!meta) {
          if (!silentIfUpToDate) {
            // No backup exists yet — create one when user taps Sync Now
            const payload = buildBackupPayload(
              draftRef.current,
              shootDaysRef.current,
              releasedRef.current,
              activeSeasonRef.current,
              regularGunsRef.current
            );
            const created = await uploadGameBookDriveBackup(token, payload, null);
            setDriveMeta(created);
            recordLastSynced(created.modifiedTime ?? new Date().toISOString(), created.id);
            setSeasonDirty(false);
            onNotify('Created Drive sync file');
          }
          return;
        }

        const remotePayload = await downloadGameBookDriveBackup(token, meta.id);
        const analysis = diffRemoteVsLocalDays(shootDaysRef.current, remotePayload.shootDays);

        // Silently merge brand-new remote days with no prompt
        if (analysis.newRemoteDays.length > 0) {
          onApplyShootDays((prev) => {
            const existingIds = new Set(prev.map((d) => d.id));
            const toAdd = analysis.newRemoteDays.filter((d) => !existingIds.has(d.id));
            return toAdd.length > 0 ? [...toAdd, ...prev].slice(0, 5000) : prev;
          });
        }

        // Silently add missing season metadata from remote without overwriting local edits
        if (remotePayload.releasedBySeason) {
          onApplyReleased((prev) =>
            mergeReleasedMaps(prev, remotePayload.releasedBySeason, 'local')
          );
        }
        if (remotePayload.regularGunsBySeason) {
          onApplyRegularGuns((prev) =>
            mergeRegularGunsMaps(prev, remotePayload.regularGunsBySeason, 'local')
          );
        }

        recordLastSynced(meta.modifiedTime ?? new Date().toISOString(), meta.id);

        if (analysis.conflicts.length > 0) {
          setStartupNewMergedCount(analysis.newRemoteDays.length);
          setStartupConflicts(analysis.conflicts);
          setPendingStartupRemote({ fileId: meta.id, payload: remotePayload });
          return;
        }

        if (analysis.newRemoteDays.length > 0) {
          onNotify(
            `Merged ${analysis.newRemoteDays.length} new ${
              analysis.newRemoteDays.length === 1 ? 'day' : 'days'
            } from Google Drive`
          );
        } else if (!silentIfUpToDate) {
          // Push current local snapshot if user explicitly asked to Sync Now and no conflicts exist
          const mergedLocalDays = [
            ...shootDaysRef.current,
            ...analysis.newRemoteDays,
          ];
          const payload = buildBackupPayload(
            draftRef.current,
            mergedLocalDays,
            mergeReleasedMaps(releasedRef.current, remotePayload.releasedBySeason, 'local'),
            activeSeasonRef.current,
            mergeRegularGunsMaps(
              regularGunsRef.current,
              remotePayload.regularGunsBySeason,
              'local'
            )
          );
          const updated = await uploadGameBookDriveBackup(token, payload, meta.id);
          setDriveMeta(updated);
          recordLastSynced(updated.modifiedTime ?? new Date().toISOString(), updated.id);
          setSeasonDirty(false);
          onNotify('Google Drive is up to date');
        }
      } catch (err) {
        handleError(err, 'Could not check Google Drive for updates.');
      } finally {
        setIsSyncing(null);
      }
    },
    [
      handleError,
      onApplyRegularGuns,
      onApplyReleased,
      onApplyShootDays,
      onNotify,
      recordLastSynced,
    ]
  );

  // Subscribe to Firebase Auth state (strictly in-memory access tokens)
  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
        setReconnectDismissed(false);
      },
      () => {
        handleAuthCleared();
      }
    );
    return unsubscribe;
  }, [handleAuthCleared]);

  // Run startup check once storage is hydrated and a Drive token is present
  useEffect(() => {
    if (!storageReady || !driveToken) return;
    if (hasCheckedThisTokenRef.current === driveToken) return;
    hasCheckedThisTokenRef.current = driveToken;

    if (autoSyncEnabled) {
      void checkAndMergeFromRemote(driveToken, true);
    } else {
      void refreshDriveMeta(driveToken);
    }
  }, [autoSyncEnabled, checkAndMergeFromRemote, driveToken, refreshDriveMeta, storageReady]);

  // Establish baseline season-data fingerprint once storage hydrates
  useEffect(() => {
    if (!storageReady) return;
    const fp = serializeSeasonDataFingerprint(
      releasedBySeason,
      regularGunsBySeason,
      activeSeasonLabel
    );
    if (lastSeasonFingerprintRef.current === null) {
      lastSeasonFingerprintRef.current = fp;
      return;
    }
    if (fp === lastSeasonFingerprintRef.current) return;

    lastSeasonFingerprintRef.current = fp;
    if (!autoSyncEnabled || !driveToken) return;

    setSeasonDirty(true);
    if (seasonDebounceTimerRef.current !== null) {
      window.clearTimeout(seasonDebounceTimerRef.current);
    }
    seasonDebounceTimerRef.current = window.setTimeout(() => {
      seasonDebounceTimerRef.current = null;
      void flushSeasonDataSync();
    }, SEASON_SYNC_DEBOUNCE_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [releasedBySeason, regularGunsBySeason, activeSeasonLabel, storageReady, autoSyncEnabled, driveToken]);

  const flushSeasonDataSync = useCallback(async () => {
    const token = driveTokenRef.current;
    if (!token || !autoSyncRef.current || !seasonDirtyRef.current) return;
    if (seasonDebounceTimerRef.current !== null) {
      window.clearTimeout(seasonDebounceTimerRef.current);
      seasonDebounceTimerRef.current = null;
    }

    setCloudError(null);
    setIsSyncing('auto');
    try {
      const existingMeta =
        driveMetaRef.current ?? (await findGameBookDriveBackup(token));
      let mergedDays = shootDaysRef.current;
      let mergedReleased = releasedRef.current;
      let mergedRegularGuns = regularGunsRef.current;

      if (existingMeta) {
        const remote = await downloadGameBookDriveBackup(token, existingMeta.id);
        const analysis = diffRemoteVsLocalDays(shootDaysRef.current, remote.shootDays);
        if (analysis.newRemoteDays.length > 0) {
          mergedDays = [...analysis.newRemoteDays, ...shootDaysRef.current].slice(0, 5000);
          onApplyShootDays((prev) => {
            const ids = new Set(prev.map((d) => d.id));
            const add = analysis.newRemoteDays.filter((d) => !ids.has(d.id));
            return add.length > 0 ? [...add, ...prev].slice(0, 5000) : prev;
          });
        }
        // Keep local season data changes while preserving remote-only seasons
        mergedReleased = mergeReleasedMaps(releasedRef.current, remote.releasedBySeason, 'local');
        mergedRegularGuns = mergeRegularGunsMaps(
          regularGunsRef.current,
          remote.regularGunsBySeason,
          'local'
        );
      }

      const payload = buildBackupPayload(
        draftRef.current,
        mergedDays,
        mergedReleased,
        activeSeasonRef.current,
        mergedRegularGuns
      );
      const updated = await uploadGameBookDriveBackup(token, payload, existingMeta?.id ?? null);
      setDriveMeta(updated);
      setSeasonDirty(false);
      recordLastSynced(updated.modifiedTime ?? new Date().toISOString(), updated.id);
    } catch (err) {
      handleError(err, 'Could not auto-sync season data.');
    } finally {
      setIsSyncing(null);
    }
  }, [handleError, onApplyShootDays, recordLastSynced]);

  // Flush pending season data sync when leaving the tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && seasonDirtyRef.current) {
        void flushSeasonDataSync();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      if (seasonDebounceTimerRef.current !== null) {
        window.clearTimeout(seasonDebounceTimerRef.current);
      }
    };
  }, [flushSeasonDataSync]);

  const handleSignIn = useCallback(async () => {
    setCloudError(null);
    setIsSigningIn(true);
    try {
      const { user, accessToken } = await signInForGoogleDrive();
      setDriveUser(user);
      setDriveToken(accessToken);
      setReconnectDismissed(false);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.';
      setCloudError(
        /popup|closed/i.test(msg)
          ? 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
          : msg
      );
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setCloudError(null);
    if (seasonDebounceTimerRef.current !== null) {
      window.clearTimeout(seasonDebounceTimerRef.current);
      seasonDebounceTimerRef.current = null;
    }
    setSeasonDirty(false);
    await signOutGoogleDrive();
    handleAuthCleared();
  }, [handleAuthCleared]);

  const handleToggleAutoSync = useCallback(
    (enabled: boolean) => {
      setAutoSyncEnabled(enabled);
      try {
        localStorage.setItem(STORAGE_KEYS.DRIVE_AUTO_SYNC, enabled ? 'true' : 'false');
      } catch {
        // Ignore storage errors
      }
      if (!enabled && seasonDebounceTimerRef.current !== null) {
        window.clearTimeout(seasonDebounceTimerRef.current);
        seasonDebounceTimerRef.current = null;
        setSeasonDirty(false);
      }
      if (enabled && driveTokenRef.current) {
        void checkAndMergeFromRemote(driveTokenRef.current, false);
      }
    },
    [checkAndMergeFromRemote]
  );

  const handleManualUpload = useCallback(
    async (existingFileId?: string | null) => {
      const token = driveTokenRef.current;
      if (!token) return;
      setCloudError(null);
      setIsSyncing('save');
      try {
        const payload = buildBackupPayload(
          draftRef.current,
          shootDaysRef.current,
          releasedRef.current,
          activeSeasonRef.current,
          regularGunsRef.current
        );
        const updatedMeta = await uploadGameBookDriveBackup(token, payload, existingFileId);
        setDriveMeta(updatedMeta);
        setSeasonDirty(false);
        recordLastSynced(updatedMeta.modifiedTime ?? new Date().toISOString(), updatedMeta.id);
        onNotify(`Saved ${payload.shootDays.length} days to Google Drive`);
      } catch (err) {
        handleError(err, 'Could not save backup to Google Drive.');
      } finally {
        setIsSyncing(null);
      }
    },
    [handleError, onNotify, recordLastSynced]
  );

  const handleManualCheckRemote = useCallback(async () => {
    const token = driveTokenRef.current;
    if (!token) return null;
    setCloudError(null);
    setIsSyncing('save');
    try {
      const existing = await findGameBookDriveBackup(token);
      setDriveMeta(existing);
      return existing;
    } catch (err) {
      handleError(err, 'Could not check Google Drive before saving.');
      return null;
    } finally {
      setIsSyncing(null);
    }
  }, [handleError]);

  const handleLoadFromDrive = useCallback(async () => {
    const token = driveTokenRef.current;
    if (!token) return;
    setCloudError(null);
    setIsSyncing('load');
    try {
      const meta = driveMetaRef.current ?? (await findGameBookDriveBackup(token));
      setDriveMeta(meta);
      if (!meta) {
        setCloudError('No gamebook-backup.json backup found in your Google Drive yet.');
        return;
      }
      const payload = await downloadGameBookDriveBackup(token, meta.id);
      onLoadBackupIntoPending(payload);
    } catch (err) {
      handleError(err, 'Could not load backup from Google Drive.');
    } finally {
      setIsSyncing(null);
    }
  }, [handleError, onLoadBackupIntoPending]);

  /**
   * Called before saving a NEW day when auto-sync is enabled.
   * Checks remote Drive file for matching (date + season) entries and prompts if found.
   */
  const checkNewDayAgainstRemote = useCallback(
    async (candidateRecord: ShootDayRecord, season: string): Promise<'proceed' | 'prompted'> => {
      const token = driveTokenRef.current;
      if (!autoSyncRef.current || !token) return 'proceed';

      try {
        const meta = await findGameBookDriveBackup(token);
        setDriveMeta(meta);
        if (!meta) return 'proceed';

        const remotePayload = await downloadGameBookDriveBackup(token, meta.id);
        const matches = findRemoteMatchesForDay(remotePayload.shootDays, candidateRecord);
        if (matches.length > 0) {
          setPendingNewDayConflict({
            draftRecord: candidateRecord,
            season,
            matches,
            remotePayload,
            remoteFileId: meta.id,
          });
          return 'prompted';
        }
        return 'proceed';
      } catch (err) {
        // Don't block local saving if Drive is temporarily unreachable
        handleError(err, 'Could not check Google Drive for duplicates.');
        return 'proceed';
      }
    },
    [handleError]
  );

  /**
   * Auto-syncs a newly saved or edited shoot day to Google Drive.
   * When `overwriteMatching` is true (editing an existing entry), any matching
   * day in Drive (same ID or same date+season) is overwritten without prompting.
   */
  const syncSavedDayToDrive = useCallback(
    async (
      record: ShootDayRecord,
      options: { overwriteMatching: boolean; targetRemoteId?: string | null }
    ) => {
      const token = driveTokenRef.current;
      if (!autoSyncRef.current || !token) return;

      setCloudError(null);
      setIsSyncing('auto');
      try {
        const meta = await findGameBookDriveBackup(token);
        let nextDays: ShootDayRecord[];
        let mergedReleased = releasedRef.current;
        let mergedRegularGuns = regularGunsRef.current;

        if (meta) {
          const remote = await downloadGameBookDriveBackup(token, meta.id);
          const matchKey = getDaySyncMatchKey(record);
          const filteredRemote = remote.shootDays.filter((r) => {
            if (options.targetRemoteId && r.id === options.targetRemoteId) return false;
            if (r.id === record.id) return false;
            if (options.overwriteMatching && matchKey && getDaySyncMatchKey(r) === matchKey) {
              return false;
            }
            return true;
          });
          nextDays = [record, ...filteredRemote].slice(0, 5000);
          mergedReleased = mergeReleasedMaps(releasedRef.current, remote.releasedBySeason, 'local');
          mergedRegularGuns = mergeRegularGunsMaps(
            regularGunsRef.current,
            remote.regularGunsBySeason,
            'local'
          );
        } else {
          const localOther = shootDaysRef.current.filter((d) => d.id !== record.id);
          nextDays = [record, ...localOther].slice(0, 5000);
        }

        const payload = buildBackupPayload(
          draftRef.current,
          nextDays,
          mergedReleased,
          activeSeasonRef.current,
          mergedRegularGuns
        );
        const updated = await uploadGameBookDriveBackup(token, payload, meta?.id ?? null);
        setDriveMeta(updated);
        setSeasonDirty(false);
        recordLastSynced(updated.modifiedTime ?? new Date().toISOString(), updated.id);
      } catch (err) {
        handleError(err, 'Could not auto-sync shoot day to Google Drive.');
      } finally {
        setIsSyncing(null);
      }
    },
    [handleError, recordLastSynced]
  );

  const resolveStartupConflicts = useCallback(
    async (choices: Record<string, ConflictResolutionChoice>) => {
      const pending = pendingStartupRemote;
      setStartupConflicts([]);
      setPendingStartupRemote(null);
      if (!pending) return;

      const updatedLocalMap = new Map<string, ShootDayRecord>();
      for (const day of shootDaysRef.current) {
        updatedLocalMap.set(day.id, day);
      }

      const extrasToAdd: ShootDayRecord[] = [];
      for (const conflict of startupConflicts) {
        const choice = choices[conflict.key] ?? 'local';
        if (choice === 'remote') {
          updatedLocalMap.set(conflict.localDay.id, {
            ...conflict.remoteDay,
            id: conflict.localDay.id,
          });
        } else if (choice === 'both') {
          const cloneId = `${conflict.remoteDay.id}-drive-${Date.now().toString(36)}`;
          extrasToAdd.push({ ...conflict.remoteDay, id: cloneId });
        }
        // 'local' leaves existing local entry in place
      }

      const nextLocalDays = [...extrasToAdd, ...Array.from(updatedLocalMap.values())].slice(
        0,
        5000
      );
      onApplyShootDays(() => nextLocalDays);

      // Push resolved state back to Drive if signed in
      const token = driveTokenRef.current;
      if (token && autoSyncRef.current) {
        setIsSyncing('auto');
        try {
          const payload = buildBackupPayload(
            draftRef.current,
            nextLocalDays,
            mergeReleasedMaps(releasedRef.current, pending.payload.releasedBySeason, 'local'),
            activeSeasonRef.current,
            mergeRegularGunsMaps(
              regularGunsRef.current,
              pending.payload.regularGunsBySeason,
              'local'
            )
          );
          const updated = await uploadGameBookDriveBackup(token, payload, pending.fileId);
          setDriveMeta(updated);
          recordLastSynced(updated.modifiedTime ?? new Date().toISOString(), updated.id);
          setSeasonDirty(false);
          onNotify('Sync conflicts resolved and saved to Drive');
        } catch (err) {
          handleError(err, 'Applied conflict choices locally, but Drive upload failed.');
        } finally {
          setIsSyncing(null);
        }
      } else {
        onNotify('Sync conflicts resolved');
      }
    },
    [
      handleError,
      onApplyShootDays,
      onNotify,
      pendingStartupRemote,
      recordLastSynced,
      startupConflicts,
    ]
  );

  const dismissStartupConflicts = useCallback(() => {
    setStartupConflicts([]);
    setPendingStartupRemote(null);
  }, []);

  const clearPendingNewDayConflict = useCallback(() => {
    setPendingNewDayConflict(null);
  }, []);

  const showReconnectBanner =
    autoSyncEnabled && !driveToken && !reconnectDismissed && storageReady;

  return {
    uiState: {
      driveUser,
      driveToken,
      driveMeta,
      isCheckingDrive,
      isSigningIn,
      isSyncing,
      autoSyncEnabled,
      seasonDirty,
      lastSyncedAt,
      cloudError,
      onSignIn: handleSignIn,
      onSignOut: handleSignOut,
      onToggleAutoSync: handleToggleAutoSync,
      onManualUpload: handleManualUpload,
      onManualCheckRemote: handleManualCheckRemote,
      onLoadFromDrive: handleLoadFromDrive,
      onSyncNow: () => checkAndMergeFromRemote(undefined, false),
    },
    showReconnectBanner,
    dismissReconnectBanner: () => setReconnectDismissed(true),
    startupConflicts,
    startupNewMergedCount,
    resolveStartupConflicts,
    dismissStartupConflicts,
    pendingNewDayConflict,
    clearPendingNewDayConflict,
    checkNewDayAgainstRemote,
    syncSavedDayToDrive,
  };
}

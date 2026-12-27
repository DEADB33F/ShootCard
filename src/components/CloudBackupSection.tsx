import React, { useEffect, useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  FolderOpen,
  Loader2,
  LogOut,
  Share,
  Upload,
} from 'lucide-react';
import {
  DRIVE_BACKUP_FILENAME,
  DriveAuthError,
  type DriveBackupFileMeta,
  downloadGameBookDriveBackup,
  findGameBookDriveBackup,
  initDriveAuth,
  signInForGoogleDrive,
  signOutGoogleDrive,
  uploadGameBookDriveBackup,
} from '../utils/googleDrive';
import type { GameBookBackupPayload } from '../utils/storage';

interface CloudBackupSectionProps {
  savedCount: number;
  buildCurrentBackup: () => GameBookBackupPayload;
  onBackupLoaded: (payload: GameBookBackupPayload) => void;
  onExportLocalFile: () => void;
  onImportLocalFile: () => void;
  onNotify: (message: string) => void;
}

function formatDriveTimestamp(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const CloudBackupSection: React.FC<CloudBackupSectionProps> = ({
  savedCount,
  buildCurrentBackup,
  onBackupLoaded,
  onExportLocalFile,
  onImportLocalFile,
  onNotify,
}) => {
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveMeta, setDriveMeta] = useState<DriveBackupFileMeta | null>(null);
  const [isCheckingDrive, setIsCheckingDrive] = useState<boolean>(false);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<'save' | 'load' | null>(null);
  const [confirmOverwrite, setConfirmOverwrite] = useState<DriveBackupFileMeta | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const refreshDriveMeta = async (token: string) => {
    setIsCheckingDrive(true);
    try {
      const meta = await findGameBookDriveBackup(token);
      setDriveMeta(meta);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveUser(null);
        setDriveToken(null);
        setDriveMeta(null);
        setCloudError(err.message);
      } else {
        setCloudError(
          err instanceof Error ? err.message : 'Unable to check Google Drive backup.'
        );
      }
    } finally {
      setIsCheckingDrive(false);
    }
  };

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
        void refreshDriveMeta(token);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
        setDriveMeta(null);
      }
    );
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = async () => {
    setCloudError(null);
    setIsSigningIn(true);
    try {
      const { user, accessToken } = await signInForGoogleDrive();
      setDriveUser(user);
      setDriveToken(accessToken);
      await refreshDriveMeta(accessToken);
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
  };

  const handleGoogleSignOut = async () => {
    setCloudError(null);
    setConfirmOverwrite(null);
    await signOutGoogleDrive();
    setDriveUser(null);
    setDriveToken(null);
    setDriveMeta(null);
  };

  const performDriveUpload = async (existingFileId?: string | null) => {
    if (!driveToken) return;
    setCloudError(null);
    setConfirmOverwrite(null);
    setIsSyncing('save');
    try {
      const payload = buildCurrentBackup();
      const updatedMeta = await uploadGameBookDriveBackup(
        driveToken,
        payload,
        existingFileId
      );
      setDriveMeta(updatedMeta);
      onNotify(`Saved ${payload.shootDays.length} days to Google Drive`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveUser(null);
        setDriveToken(null);
        setDriveMeta(null);
      }
      setCloudError(
        err instanceof Error ? err.message : 'Could not save backup to Google Drive.'
      );
    } finally {
      setIsSyncing(null);
    }
  };

  const handleClickSaveToDrive = async () => {
    if (!driveToken) return;
    setCloudError(null);
    setIsSyncing('save');
    try {
      const existing = await findGameBookDriveBackup(driveToken);
      setDriveMeta(existing);
      if (existing) {
        // Explicit confirmation required before overwriting an existing Drive file
        setIsSyncing(null);
        setConfirmOverwrite(existing);
        return;
      }
    } catch (err) {
      setIsSyncing(null);
      if (err instanceof DriveAuthError) {
        setDriveUser(null);
        setDriveToken(null);
        setDriveMeta(null);
      }
      setCloudError(
        err instanceof Error ? err.message : 'Could not check Google Drive before saving.'
      );
      return;
    }
    await performDriveUpload(null);
  };

  const handleLoadFromDrive = async () => {
    if (!driveToken) return;
    setCloudError(null);
    setConfirmOverwrite(null);
    setIsSyncing('load');
    try {
      const meta = driveMeta ?? (await findGameBookDriveBackup(driveToken));
      setDriveMeta(meta);
      if (!meta) {
        setCloudError(`No ${DRIVE_BACKUP_FILENAME} backup found in your Google Drive yet.`);
        return;
      }
      const payload = await downloadGameBookDriveBackup(driveToken, meta.id);
      onBackupLoaded(payload);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveUser(null);
        setDriveToken(null);
        setDriveMeta(null);
      }
      setCloudError(
        err instanceof Error ? err.message : 'Could not load backup from Google Drive.'
      );
    } finally {
      setIsSyncing(null);
    }
  };

  const handleSaveToICloud = async () => {
    setCloudError(null);
    const payload = buildCurrentBackup();
    const json = JSON.stringify(payload, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = `gamebook-backup-${dateStamp}.json`;

    try {
      const file = new File([json], filename, { type: 'application/json' });
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: 'GameBook Backup',
          files: [file],
        });
        onNotify('Opened share sheet for iCloud');
        return;
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
    }

    // Fallback: download so user can move it into iCloud / Files
    onExportLocalFile();
  };

  const formattedModified = formatDriveTimestamp(driveMeta?.modifiedTime);

  return (
    <div className="mt-3 space-y-3">
      {/* Google Drive Sync */}
      <div className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Google Drive
            </span>
          </div>
          {driveUser && (
            <button
              type="button"
              onClick={() => void handleGoogleSignOut()}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              Sign out
            </button>
          )}
        </div>

        {!driveUser || !driveToken ? (
          <div className="space-y-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Sync with Google Drive.
            </p>
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleGoogleSignIn()}
              className="inline-flex min-h-[40px] items-center justify-center gap-2.5 rounded-lg border border-[#747775] bg-white px-4 py-2 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-500 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
              ) : (
                <svg
                  className="h-4 w-4 shrink-0"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>{isSigningIn ? 'Connecting…' : 'Sign in with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="text-xs text-zinc-600 dark:text-zinc-300">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {driveUser.email}
              </span>
              {isCheckingDrive ? (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">· Checking backup…</span>
              ) : formattedModified ? (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">
                  · Last saved {formattedModified}
                </span>
              ) : (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">· No Drive backup yet</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSyncing !== null}
                onClick={() => void handleClickSaveToDrive()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {isSyncing === 'save' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Save to Drive
              </button>
              <button
                type="button"
                disabled={isSyncing !== null || (!driveMeta && !isCheckingDrive)}
                onClick={() => void handleLoadFromDrive()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                {isSyncing === 'load' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudDownload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Load from Drive
              </button>
            </div>
          </div>
        )}

        {confirmOverwrite && (
          <div
            role="status"
            className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <p>
              Overwrite <span className="font-mono font-semibold">{DRIVE_BACKUP_FILENAME}</span> in
              Google Drive
              {formattedModified ? ` (saved ${formattedModified})` : ''} with your {savedCount}{' '}
              {savedCount === 1 ? 'shoot day' : 'shoot days'}?
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void performDriveUpload(confirmOverwrite.id)}
                className="min-h-[34px] rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Confirm Overwrite
              </button>
              <button
                type="button"
                onClick={() => setConfirmOverwrite(null)}
                className="min-h-[34px] rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200 dark:hover:bg-amber-950"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {cloudError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            {cloudError}
          </div>
        )}
      </div>

      {/* iCloud Shortcut (uses native device share / file picker) */}
      <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40">
        <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          iCloud
        </span>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Manual Backup / Restore to iCloud
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSaveToICloud()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <Share className="h-3.5 w-3.5" aria-hidden="true" />
            Save to iCloud
          </button>
          <button
            type="button"
            onClick={onImportLocalFile}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Open from iCloud
          </button>
        </div>
      </div>

      {/* Local File Export / Import */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={onExportLocalFile}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export Backup
        </button>
        <button
          type="button"
          onClick={onImportLocalFile}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          Import Backup
        </button>
      </div>
    </div>
  );
};

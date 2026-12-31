import React, { useState } from 'react';
import { type User } from 'firebase/auth';
import {
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Loader2,
  LogOut,
  RefreshCw,
  Share,
  Upload,
} from 'lucide-react';
import {
  DRIVE_BACKUP_FILENAME,
  type DriveBackupFileMeta,
} from '../utils/googleDrive';
import type { GameBookBackupPayload } from '../utils/storage';
import { buildGoogleDriveShareUrl, formatSyncTimeAgo } from '../utils/syncLogic';

export interface DriveSyncUIState {
  driveUser: User | null;
  driveToken: string | null;
  driveMeta: DriveBackupFileMeta | null;
  isCheckingDrive: boolean;
  isSigningIn: boolean;
  isSyncing: 'save' | 'load' | 'auto' | null;
  autoSyncEnabled: boolean;
  seasonDirty: boolean;
  lastSyncedAt: string | null;
  cloudError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToggleAutoSync: (enabled: boolean) => void;
  onManualUpload: (existingFileId?: string | null) => Promise<void>;
  onManualCheckRemote: () => Promise<DriveBackupFileMeta | null>;
  onLoadFromDrive: () => Promise<void>;
  onSyncNow: () => Promise<void>;
}

interface CloudBackupSectionProps {
  savedCount: number;
  buildCurrentBackup: () => GameBookBackupPayload;
  onExportLocalFile: () => void;
  onImportLocalFile: () => void;
  onNotify: (message: string) => void;
  driveSync: DriveSyncUIState;
}

function formatDriveTimestamp(iso?: string | null): string | null {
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
  onExportLocalFile,
  onImportLocalFile,
  onNotify,
  driveSync,
}) => {
  const [confirmOverwrite, setConfirmOverwrite] = useState<DriveBackupFileMeta | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const {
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
  } = driveSync;

  const handleClickSaveToDrive = async () => {
    if (!driveToken) return;
    const existing = await driveSync.onManualCheckRemote();
    if (existing) {
      setConfirmOverwrite(existing);
      return;
    }
    await driveSync.onManualUpload(null);
  };

  const handleConfirmOverwrite = async () => {
    if (!confirmOverwrite) return;
    const targetId = confirmOverwrite.id;
    setConfirmOverwrite(null);
    await driveSync.onManualUpload(targetId);
  };

  const handleCopyShareLink = async () => {
    if (!driveMeta?.id) return;
    const shareUrl = driveMeta.webViewLink || buildGoogleDriveShareUrl(driveMeta.id);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify('Copied Google Drive share link');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onNotify('Could not copy link — copy it directly from Google Drive.');
    }
  };

  const handleSaveToICloud = async () => {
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

    onExportLocalFile();
  };

  const formattedModified = formatDriveTimestamp(driveMeta?.modifiedTime);
  const lastSyncRelative = formatSyncTimeAgo(lastSyncedAt ?? driveMeta?.modifiedTime);

  return (
    <div className="mt-3 space-y-3">
      {/* Google Drive Sync */}
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40">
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
              onClick={() => void driveSync.onSignOut()}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              Sign out
            </button>
          )}
        </div>

        {!driveUser || !driveToken ? (
          <div className="space-y-2.5">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {autoSyncEnabled
                ? 'Auto-sync is turned on — sign in with Google to check for updates and keep your Drive file synced.'
                : 'Sync your gamebook across devices and share a read-only link with GameBook Viewer.'}
            </p>
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void driveSync.onSignIn()}
              className="inline-flex min-h-[40px] items-center justify-center gap-2.5 rounded-lg border border-[#747775] bg-white px-4 py-2 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-500 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
              ) : (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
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
          <div className="space-y-3">
            <div className="text-xs text-zinc-600 dark:text-zinc-300">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">
                {driveUser.email}
              </span>
              {isCheckingDrive || isSyncing === 'auto' ? (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">· Syncing…</span>
              ) : seasonDirty && autoSyncEnabled ? (
                <span className="ml-2 text-amber-700 dark:text-amber-400">
                  · Season changes pending sync
                </span>
              ) : lastSyncRelative ? (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">
                  · Last synced {lastSyncRelative}
                </span>
              ) : (
                <span className="ml-2 text-zinc-500 dark:text-zinc-400">· No Drive backup yet</span>
              )}
            </div>

            {/* Auto-Sync toggle */}
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 dark:border-zinc-700 dark:bg-zinc-900">
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Auto-sync with Google Drive
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  Syncs new and edited days automatically, checks Drive on open, and batches live
                  season data edits every 25 seconds.
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoSyncEnabled}
                onChange={(e) => driveSync.onToggleAutoSync(e.target.checked)}
                className="mt-0.5 h-4.5 w-4.5 shrink-0 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-800"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              {autoSyncEnabled && (
                <button
                  type="button"
                  disabled={isSyncing !== null}
                  onClick={() => void driveSync.onSyncNow()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {isSyncing === 'auto' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Sync Now
                </button>
              )}
              <button
                type="button"
                disabled={isSyncing !== null}
                onClick={() => void handleClickSaveToDrive()}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap ${
                  autoSyncEnabled
                    ? 'border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
                    : 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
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
                onClick={() => void driveSync.onLoadFromDrive()}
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

        {/* Companion GameBook Viewer link & share link helper */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-2.5 dark:border-zinc-700/80">
          <div className="min-w-0 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="font-medium text-zinc-700 dark:text-zinc-200">
              GameBook Viewer
            </span>
            <span> · Share your Drive file link for read-only viewing</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {driveMeta?.id && (
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedLink ? 'Copied' : 'Copy Drive Link'}
              </button>
            )}
            <a
              href="./viewer/"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Open Viewer
            </a>
          </div>
        </div>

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
                onClick={() => void handleConfirmOverwrite()}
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

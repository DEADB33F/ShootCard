import React, { useRef, useState } from 'react';
import { Monitor, Moon, RefreshCw, RotateCcw, Sun } from 'lucide-react';
import type { UpdateCheckStatus } from '../hooks/useAppUpdater';
import type { PWAInstallState } from '../hooks/usePWAInstall';
import type { AppDefaults, PaperPresetId, ThemeMode } from '../types/gamebook';
import { PAPER_SPECS } from '../utils/gamebookLogic';
import type { GameBookBackupPayload } from '../utils/storage';
import { CloudBackupSection } from './CloudBackupSection';
import { PWAInstallButton } from './PWAStatus';

interface SettingsTabProps {
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  savedDaysCount: number;
  appDefaults: AppDefaults;
  onChangeAppDefaults: (updater: (prev: AppDefaults) => AppDefaults) => void;
  buildCurrentBackup: () => GameBookBackupPayload;
  pendingBackup: GameBookBackupPayload | null;
  backupError: string | null;
  onExportLocalFile: () => void;
  onBackupFileSelected: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBackupLoaded: (payload: GameBookBackupPayload) => void;
  onApplyBackup: (mode: 'merge' | 'replace') => void;
  onCancelPendingBackup: () => void;
  onResetSampleDay: () => void;
  onNotify: (msg: string) => void;
  needRefresh: boolean;
  updateCheckStatus: UpdateCheckStatus;
  isClearingCache: boolean;
  buildLabel: string;
  onCheckForUpdate: () => void;
  onApplyUpdate: () => void;
  onClearCacheAndReload: () => void;
  pwaInstall: PWAInstallState;
}

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: 'light', label: 'Light', icon: <Sun className="h-4 w-4" aria-hidden="true" /> },
  { value: 'auto', label: 'Auto', icon: <Monitor className="h-4 w-4" aria-hidden="true" /> },
  { value: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" aria-hidden="true" /> },
];

export const SettingsTab: React.FC<SettingsTabProps> = ({
  themeMode,
  onChangeThemeMode,
  savedDaysCount,
  appDefaults,
  onChangeAppDefaults,
  buildCurrentBackup,
  pendingBackup,
  backupError,
  onExportLocalFile,
  onBackupFileSelected,
  onBackupLoaded,
  onApplyBackup,
  onCancelPendingBackup,
  onResetSampleDay,
  onNotify,
  needRefresh,
  updateCheckStatus,
  isClearingCache,
  buildLabel,
  onCheckForUpdate,
  onApplyUpdate,
  onClearCacheAndReload,
  pwaInstall,
}) => {
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [quarryText, setQuarryText] = useState(() =>
    appDefaults.defaultQuarryNames.join(', ')
  );

  const commitDefaultQuarry = () => {
    const parsed = quarryText
      .split(/,|\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length === 0) return;
    onChangeAppDefaults((prev) => ({
      ...prev,
      defaultQuarryNames: parsed,
    }));
    setQuarryText(parsed.join(', '));
    onNotify('Updated default quarry list');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Appearance */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Appearance
            </h2>
          </div>

          <div
            role="group"
            aria-label="Theme mode"
            className="inline-grid grid-cols-3 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-700 dark:bg-zinc-800"
          >
            {THEME_OPTIONS.map((opt) => {
              const active = themeMode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeThemeMode(opt.value)}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Backup, Restore & Sync */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          Backup, Restore & Sync
        </h2>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Sync your shgamebook across devices or export a local backup file.
        </p>

        <input
          ref={backupInputRef}
          type="file"
          accept=".json,application/json"
          onChange={onBackupFileSelected}
          className="hidden"
        />

        <div className="mt-4">
          <CloudBackupSection
            savedCount={savedDaysCount}
            buildCurrentBackup={buildCurrentBackup}
            onBackupLoaded={onBackupLoaded}
            onExportLocalFile={onExportLocalFile}
            onImportLocalFile={() => backupInputRef.current?.click()}
            onNotify={onNotify}
          />
        </div>

        {backupError && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
            {backupError}
          </div>
        )}

        {pendingBackup && (
          <div className="mt-3 space-y-2.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-100">
            <div>
              <span className="font-semibold">
                Backup ready: {pendingBackup.shootDays.length}{' '}
                {pendingBackup.shootDays.length === 1 ? 'shoot day' : 'shoot days'}
              </span>
              <span className="ml-1.5 text-blue-800 dark:text-blue-300">
                (from {pendingBackup.exportedAt.slice(0, 10)})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onApplyBackup('merge')}
                className="min-h-[36px] rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Merge with Existing
              </button>
              <button
                type="button"
                onClick={() => onApplyBackup('replace')}
                className="min-h-[36px] rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100 dark:border-blue-800 dark:bg-zinc-900 dark:text-blue-200 dark:hover:bg-blue-950"
              >
                Replace All
              </button>
              <button
                type="button"
                onClick={onCancelPendingBackup}
                className="min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/40"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* New Day Defaults */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            New Day Defaults
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Used whenever you start a new blank shoot day.
          </p>
        </div>

        <div>
          <label
            htmlFor="default-paper-select"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            Default Card Stock
          </label>
          <select
            id="default-paper-select"
            value={appDefaults.defaultPaperPreset}
            onChange={(e) => {
              const next = e.target.value as PaperPresetId;
              onChangeAppDefaults((prev) => ({ ...prev, defaultPaperPreset: next }));
            }}
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none sm:max-w-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
          >
            {(Object.keys(PAPER_SPECS) as PaperPresetId[]).map((presetKey) => (
              <option key={presetKey} value={presetKey}>
                {PAPER_SPECS[presetKey].label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="default-quarry-input"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            Default Quarry Rows
          </label>
          <input
            id="default-quarry-input"
            type="text"
            value={quarryText}
            onChange={(e) => setQuarryText(e.target.value)}
            onBlur={commitDefaultQuarry}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            placeholder="Pheasants, Partridge, Duck, Woodcock, Various"
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Separate species with commas. Saved automatically when you leave the field.
          </p>
        </div>
      </section>

      {/* App Tools */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            App & Data Tools
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Load Sample Shoot Day
            </span>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">
              Replaces only the unsaved form draft (your saved days remain intact).
            </span>
          </div>
          <button
            type="button"
            onClick={onResetSampleDay}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Load Sample Day
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
          <div className="min-w-0">
            <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
              App Updates
            </span>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">
              {updateCheckStatus === 'checking' && 'Checking for a newer version…'}
              {updateCheckStatus === 'up-to-date' && `You're up to date · Build ${buildLabel}`}
              {updateCheckStatus === 'update-available' && 'A new version is ready to install.'}
              {updateCheckStatus === 'offline' && 'Offline — using your cached version.'}
              {updateCheckStatus === 'error' && "Couldn't reach the server to check for updates."}
              {updateCheckStatus === 'idle' && `Build ${buildLabel} · Saved data stays intact on refresh.`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {needRefresh ? (
              <button
                type="button"
                onClick={onApplyUpdate}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Update & Reload
              </button>
            ) : (
              <button
                type="button"
                disabled={updateCheckStatus === 'checking' || isClearingCache}
                onClick={onCheckForUpdate}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${updateCheckStatus === 'checking' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                Check for Updates
              </button>
            )}
            <button
              type="button"
              disabled={isClearingCache}
              onClick={onClearCacheAndReload}
              title="Clears cached app files only — keeps all saved shoot days, watermarks, and settings."
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              {isClearingCache ? 'Clearing…' : 'Clear Cache & Reload'}
            </button>
          </div>
        </div>

        {pwaInstall.canShowInstallUI && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div>
              <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Install on Device
              </span>
              <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                Run GameBook App offline directly from your home screen or desktop.
              </span>
            </div>
            <PWAInstallButton installState={pwaInstall} />
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookmarkPlus, Cloud, RefreshCw, Smartphone, X } from 'lucide-react';
import type { ShootDayRecord } from '../types/gamebook';
import {
  computeBagMetrics,
  getRecordSeasonLabel,
  parseGunsList,
} from '../utils/gamebookLogic';
import type { SyncConflictPair } from '../utils/syncLogic';

export type ConflictResolutionChoice = 'local' | 'remote' | 'both';

interface StartupConflictsModalProps {
  isOpen: boolean;
  conflicts: SyncConflictPair[];
  newMergedCount: number;
  onResolveAll: (choices: Record<string, ConflictResolutionChoice>) => void;
  onCancel: () => void;
}

function summarizeDay(rec: ShootDayRecord) {
  const bag = computeBagMetrics(
    rec.draft.quarryItems,
    rec.draft.shotCount,
    true
  );
  const gunsCount = parseGunsList(rec.draft.gunsListRaw).length;
  const quarryText = bag.visibleItems
    .map((q) => `${q.name.trim()} ${q.numericQty}`)
    .join(', ');
  return {
    title: rec.draft.dayDetails.trim() || getRecordSeasonLabel(rec),
    date: rec.draft.shootDate.trim() || rec.updatedAt,
    season: getRecordSeasonLabel(rec),
    totalBag: bag.totalBag,
    shots: bag.numericShots,
    ratio: bag.shotAverageLabel,
    gunsCount,
    quarryText,
    notes: rec.draft.dayNotes.trim(),
  };
}

export const StartupConflictsModal: React.FC<StartupConflictsModalProps> = ({
  isOpen,
  conflicts,
  newMergedCount,
  onResolveAll,
  onCancel,
}) => {
  const [choices, setChoices] = useState<Record<string, ConflictResolutionChoice>>({});

  useEffect(() => {
    if (isOpen) {
      const defaults: Record<string, ConflictResolutionChoice> = {};
      for (const c of conflicts) {
        defaults[c.key] = 'local';
      }
      setChoices(defaults);
    }
  }, [isOpen, conflicts]);

  if (!isOpen || conflicts.length === 0) return null;

  const setChoice = (key: string, choice: ConflictResolutionChoice) => {
    setChoices((prev) => ({ ...prev, [key]: choice }));
  };

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-zinc-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-conflicts-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700" />

        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="sync-conflicts-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Sync Conflicts Found ({conflicts.length})
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {newMergedCount > 0
                  ? `${newMergedCount} new ${newMergedCount === 1 ? 'day was' : 'days were'} already merged automatically. Choose which copy to keep for the matching days below.`
                  : 'Matching shoot days (same date and season) differ between this device and Google Drive.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Resolve later"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {conflicts.map((conflict) => {
            const local = summarizeDay(conflict.localDay);
            const remote = summarizeDay(conflict.remoteDay);
            const selected = choices[conflict.key] ?? 'local';

            return (
              <div
                key={conflict.key}
                className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/50"
              >
                <div>
                  <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {local.date} · {local.season}
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Choose which version to keep for this shoot day.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setChoice(conflict.key, 'local')}
                    className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                      selected === 'local'
                        ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>This Device</span>
                    </div>
                    <div className="mt-1 font-mono text-zinc-700 tabular-nums dark:text-zinc-300">
                      Bag {local.totalBag}
                      {local.shots !== null ? ` · Shots ${local.shots}` : ''} · {local.gunsCount} guns
                    </div>
                    {local.title !== local.season && (
                      <div className="mt-0.5 truncate text-zinc-600 dark:text-zinc-400">
                        {local.title}
                      </div>
                    )}
                    {local.quarryText && (
                      <div className="mt-0.5 truncate text-zinc-500 dark:text-zinc-500">
                        {local.quarryText}
                      </div>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setChoice(conflict.key, 'remote')}
                    className={`rounded-xl border p-3 text-left text-xs transition-colors ${
                      selected === 'remote'
                        ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-zinc-900 dark:text-zinc-100">
                      <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Google Drive Copy</span>
                    </div>
                    <div className="mt-1 font-mono text-zinc-700 tabular-nums dark:text-zinc-300">
                      Bag {remote.totalBag}
                      {remote.shots !== null ? ` · Shots ${remote.shots}` : ''} · {remote.gunsCount} guns
                    </div>
                    {remote.title !== remote.season && (
                      <div className="mt-0.5 truncate text-zinc-600 dark:text-zinc-400">
                        {remote.title}
                      </div>
                    )}
                    {remote.quarryText && (
                      <div className="mt-0.5 truncate text-zinc-500 dark:text-zinc-500">
                        {remote.quarryText}
                      </div>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {(['local', 'remote', 'both'] as ConflictResolutionChoice[]).map((opt) => {
                    const active = selected === opt;
                    const label =
                      opt === 'local'
                        ? 'Keep Local'
                        : opt === 'remote'
                          ? 'Use Drive Copy'
                          : 'Keep Both';
                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setChoice(conflict.key, opt)}
                        className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                            : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 border-t border-zinc-200 px-6 py-4 pb-safe sm:flex-row sm:justify-end dark:border-zinc-800">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Decide Later
          </button>
          <button
            type="button"
            onClick={() => onResolveAll(choices)}
            className="min-h-[42px] rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            Apply Choices & Sync
          </button>
        </div>
      </div>
    </div>
  );
};

interface RemoteDuplicateWarningModalProps {
  isOpen: boolean;
  dateLabel: string;
  seasonLabel: string;
  matches: ShootDayRecord[];
  onCancel: () => void;
  onOverwriteRemote: (targetId: string) => void;
  onAddExtra: () => void;
}

export const RemoteDuplicateWarningModal: React.FC<RemoteDuplicateWarningModalProps> = ({
  isOpen,
  dateLabel,
  seasonLabel,
  matches,
  onCancel,
  onOverwriteRemote,
  onAddExtra,
}) => {
  const [selectedId, setSelectedId] = useState<string>(matches[0]?.id ?? '');

  useEffect(() => {
    if (isOpen) {
      setSelectedId(matches[0]?.id ?? '');
    }
  }, [isOpen, matches]);

  if (!isOpen || matches.length === 0) return null;

  const targetId = matches.some((m) => m.id === selectedId) ? selectedId : matches[0].id;

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-zinc-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="remote-dup-title"
    >
      <div className="w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700" />

        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="remote-dup-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Already Saved in Google Drive
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Your synced Drive file already has {matches.length === 1 ? 'an entry' : `${matches.length} entries`} for{' '}
                {dateLabel} ({seasonLabel}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel save"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 px-6 py-5">
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            Overwrite the matching entry in Google Drive with this new log, or add it as an extra
            shoot day for the same date and season?
          </p>

          <div className="max-h-48 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
            {matches.map((rec) => {
              const info = summarizeDay(rec);
              const selected = rec.id === targetId;
              return (
                <label
                  key={rec.id}
                  className={`flex cursor-pointer items-center gap-3 px-3.5 py-2.5 text-xs ${
                    selected
                      ? 'bg-amber-50/70 dark:bg-amber-950/40'
                      : 'bg-white dark:bg-zinc-900'
                  }`}
                >
                  {matches.length > 1 && (
                    <input
                      type="radio"
                      name="remote-overwrite-target"
                      checked={selected}
                      onChange={() => setSelectedId(rec.id)}
                      className="h-4 w-4 border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-950"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                      {info.title}
                    </div>
                    <div className="font-mono text-zinc-500 tabular-nums dark:text-zinc-400">
                      Bag {info.totalBag}
                      {info.shots !== null ? ` · Shots ${info.shots}` : ''} · {info.date}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-zinc-200 px-6 py-4 pb-safe sm:flex-row sm:flex-wrap sm:justify-end dark:border-zinc-800">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 sm:order-1 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onAddExtra}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 sm:order-2 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Extra Entry
          </button>
          <button
            type="button"
            onClick={() => onOverwriteRemote(targetId)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:order-3 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Overwrite Drive Entry
          </button>
        </div>
      </div>
    </div>
  );
};

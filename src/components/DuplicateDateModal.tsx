import React, { useEffect, useState } from 'react';
import { AlertTriangle, BookmarkPlus, RefreshCw, X } from 'lucide-react';
import type { ShootDayRecord } from '../types/gamebook';
import { computeBagMetrics, getRecordSeasonLabel } from '../utils/gamebookLogic';

interface DuplicateDateModalProps {
  isOpen: boolean;
  dateLabel: string;
  matches: ShootDayRecord[];
  onCancel: () => void;
  onOverwrite: (targetId: string) => void;
  onAddExtra: () => void;
}

export const DuplicateDateModal: React.FC<DuplicateDateModalProps> = ({
  isOpen,
  dateLabel,
  matches,
  onCancel,
  onOverwrite,
  onAddExtra,
}) => {
  const [selectedOverwriteId, setSelectedOverwriteId] = useState<string>(matches[0]?.id ?? '');

  useEffect(() => {
    if (isOpen) {
      setSelectedOverwriteId(matches[0]?.id ?? '');
    }
  }, [isOpen, matches]);

  if (!isOpen || matches.length === 0) return null;

  const targetId =
    matches.some((m) => m.id === selectedOverwriteId) ? selectedOverwriteId : matches[0].id;

  return (
    <div
      className="no-print fixed inset-0 z-[60] flex items-end justify-center bg-zinc-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duplicate-date-title"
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
                id="duplicate-date-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Date Already Logged
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {matches.length === 1
                  ? `A saved shoot day already exists for ${dateLabel}.`
                  : `${matches.length} saved shoot days already exist for ${dateLabel}.`}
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

        <div className="space-y-4 px-6 py-5">
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            Would you like to overwrite the existing entry, or save this as an extra log for the
            same date?
          </p>

          <div className="max-h-48 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
            {matches.map((rec) => {
              const bag = computeBagMetrics(
                rec.draft.quarryItems,
                rec.draft.shotCount,
                rec.draft.showShotAverage
              );
              const season = getRecordSeasonLabel(rec);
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
                      name="duplicate-overwrite-target"
                      checked={selected}
                      onChange={() => setSelectedOverwriteId(rec.id)}
                      className="h-4 w-4 border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-950"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                      {rec.draft.dayDetails.trim() || season}
                    </div>
                    <div className="text-zinc-500 dark:text-zinc-400">
                      Bag {bag.totalBag} · {season} · {rec.draft.shootDate.trim() || rec.updatedAt}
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
            onClick={() => onOverwrite(targetId)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:order-3 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Overwrite Existing
          </button>
        </div>
      </div>
    </div>
  );
};

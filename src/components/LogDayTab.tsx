import React, { useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  Trash2,
} from 'lucide-react';
import type { ShootDayDraft, ShootDayRecord } from '../types/gamebook';
import { DayDetailsEditor } from './DayDetailsEditor';
import { GunsEditor } from './GunsEditor';

interface LogDayTabProps {
  draft: ShootDayDraft;
  onChangeDraft: (updater: (prev: ShootDayDraft) => ShootDayDraft) => void;
  parsedGuns: string[];
  knownGunNames: string[];
  regularGuns?: string[];
  previousDayGuns?: string[];
  activeSeasonLabel: string;
  seasonDays: ShootDayRecord[];
  editingDayId: string | null;
  isDaySaved: boolean;
  saveNotice: string | null;
  onSelectDay: (id: string) => void;
  onNewBlankDay: () => void;
  onSaveNewDay: () => void;
  onUpdateDay: () => void;
  onDeleteDay: (id: string) => void;
}

export const LogDayTab: React.FC<LogDayTabProps> = ({
  draft,
  onChangeDraft,
  parsedGuns,
  knownGunNames,
  regularGuns,
  previousDayGuns,
  activeSeasonLabel,
  seasonDays,
  editingDayId,
  isDaySaved,
  saveNotice,
  onSelectDay,
  onNewBlankDay,
  onSaveNewDay,
  onUpdateDay,
  onDeleteDay,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const currentIdx = editingDayId
    ? seasonDays.findIndex((day) => day.id === editingDayId)
    : -1;
  const isEditingInSeason = currentIdx >= 0;

  const handlePrevDay = () => {
    if (seasonDays.length === 0) return;
    if (currentIdx === -1) {
      onSelectDay(seasonDays[seasonDays.length - 1].id);
    } else if (currentIdx > 0) {
      onSelectDay(seasonDays[currentIdx - 1].id);
    }
    setConfirmDeleteId(null);
  };

  const handleNextDay = () => {
    if (seasonDays.length === 0) return;
    if (currentIdx === -1) {
      onSelectDay(seasonDays[0].id);
    } else if (currentIdx < seasonDays.length - 1) {
      onSelectDay(seasonDays[currentIdx + 1].id);
    }
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-5">
      {/* Saved-Day Cycler & Save Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
            <button
              type="button"
              disabled={
                seasonDays.length === 0 || (isEditingInSeason && currentIdx === 0)
              }
              onClick={handlePrevDay}
              aria-label="Previous saved day"
              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-zinc-700 hover:bg-white disabled:opacity-35 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[116px] px-2 text-center font-mono text-xs font-semibold text-zinc-800 tabular-nums whitespace-nowrap dark:text-zinc-200">
              {seasonDays.length === 0
                ? 'No saved days'
                : isEditingInSeason
                  ? `Day ${currentIdx + 1} of ${seasonDays.length}`
                  : `New · ${seasonDays.length} saved`}
            </span>
            <button
              type="button"
              disabled={
                seasonDays.length === 0 ||
                (isEditingInSeason && currentIdx === seasonDays.length - 1)
              }
              onClick={handleNextDay}
              aria-label="Next saved day"
              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-md text-zinc-700 hover:bg-white disabled:opacity-35 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {seasonDays.length > 0 && (
            <select
              aria-label="Jump to saved shoot day"
              value={isEditingInSeason ? editingDayId ?? '' : ''}
              onChange={(e) => {
                const val = e.target.value;
                setConfirmDeleteId(null);
                if (val) onSelectDay(val);
              }}
              className="min-h-[38px] max-w-[220px] rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:border-blue-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:focus:border-blue-500"
            >
              <option value="">Jump to saved day…</option>
              {seasonDays.map((day, idx) => (
                <option key={day.id} value={day.id}>
                  #{idx + 1} · {day.draft.shootDate.trim() || day.updatedAt}
                  {day.draft.dayDetails.trim() ? ` — ${day.draft.dayDetails.trim()}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saveNotice && (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {saveNotice}
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              setConfirmDeleteId(null);
              onNewBlankDay();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New Day
          </button>

          {editingDayId && (
            confirmDeleteId === editingDayId ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 py-1 dark:border-red-900/60 dark:bg-red-950/50">
                <span className="text-xs font-medium text-red-900 dark:text-red-200">
                  Delete?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteDay(editingDayId);
                    setConfirmDeleteId(null);
                  }}
                  className="min-h-[28px] rounded-md bg-red-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-800"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[28px] rounded-md px-2 py-1 text-xs font-medium text-zinc-700 hover:bg-white dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteId(editingDayId)}
                aria-label="Delete this saved shoot day"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            )
          )}

          {editingDayId ? (
            <button
              type="button"
              onClick={onUpdateDay}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {isDaySaved ? 'Saved' : 'Update Day'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSaveNewDay}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Save Day
            </button>
          )}
        </div>
      </div>

      {/* Two-column split on wider screens */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Shoot Day Details
            </h2>
            <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
              {activeSeasonLabel}
            </span>
          </div>
          <DayDetailsEditor draft={draft} onChange={onChangeDraft} />
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Guns & Guests
            </h2>
          </div>
          <GunsEditor
            draft={draft}
            parsedGuns={parsedGuns}
            knownGunNames={knownGunNames}
            regularGuns={regularGuns}
            previousDayGuns={previousDayGuns}
            onChange={onChangeDraft}
          />
        </section>
      </div>
    </div>
  );
};

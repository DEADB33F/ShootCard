import React, { useMemo } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { QuarryEntry, ShootDayDraft } from '../types/gamebook';
import {
  checkDateWithinTwoDays,
  computeBagMetrics,
  formatTodayShootDate,
} from '../utils/gamebookLogic';

interface DayDetailsEditorProps {
  draft: ShootDayDraft;
  isEditingExistingDay?: boolean;
  onChange: (updater: (prev: ShootDayDraft) => ShootDayDraft) => void;
}

export const DayDetailsEditor: React.FC<DayDetailsEditorProps> = ({
  draft,
  isEditingExistingDay = false,
  onChange,
}) => {
  const updateField = <K extends keyof ShootDayDraft>(key: K, value: ShootDayDraft[K]) => {
    onChange((prev) => ({ ...prev, [key]: value }));
  };

  const updateQuarry = (id: string, patch: Partial<QuarryEntry>) => {
    onChange((prev) => ({
      ...prev,
      quarryItems: prev.quarryItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const addQuarry = () => {
    const newId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    onChange((prev) => ({
      ...prev,
      quarryItems: [...prev.quarryItems, { id: newId, name: '', quantity: '', note: '' }],
    }));
  };

  const removeQuarry = (id: string) => {
    onChange((prev) => ({
      ...prev,
      quarryItems: prev.quarryItems.filter((item) => item.id !== id),
    }));
  };

  const metrics = useMemo(
    () => computeBagMetrics(draft.quarryItems, draft.shotCount, draft.showShotAverage),
    [draft.quarryItems, draft.shotCount, draft.showShotAverage]
  );

  const dateCheck = useMemo(
    () => checkDateWithinTwoDays(draft.shootDate),
    [draft.shootDate]
  );
  const showDateWarning =
    !isEditingExistingDay && !dateCheck.isWithinTwoDays && Boolean(dateCheck.message);

  return (
    <div className="space-y-6">
      {/* Date & Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="shoot-date"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            Date
          </label>
          <input
            id="shoot-date"
            type="text"
            value={draft.shootDate}
            onChange={(e) => updateField('shootDate', e.target.value)}
            placeholder="Friday, 18 December 2026"
            className={`mt-1.5 min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 ${
              showDateWarning
                ? 'border-amber-400 focus:border-amber-600 focus:ring-amber-500/20 dark:border-amber-600'
                : 'border-zinc-300 focus:border-blue-700 focus:ring-blue-700/15 dark:border-zinc-700 dark:focus:border-blue-500 dark:focus:ring-blue-500/20'
            }`}
          />
        </div>

        <div>
          <label
            htmlFor="day-details"
            className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
          >
            Details
          </label>
          <input
            id="day-details"
            type="text"
            value={draft.dayDetails}
            onChange={(e) => updateField('dayDetails', e.target.value)}
            placeholder="e.g. Beater's Day, Family Day, Day #4"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />
        </div>
      </div>

      {showDateWarning && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <span>{dateCheck.message}</span>
          </div>
          <button
            type="button"
            onClick={() => updateField('shootDate', formatTodayShootDate())}
            className="min-h-[32px] rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200 dark:hover:bg-amber-950"
          >
            Set to Today
          </button>
        </div>
      )}

      {/* Bag / Quarry Counts */}
      <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Bag / Quarry
          </h3>
          <button
            type="button"
            onClick={addQuarry}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Quarry
          </button>
        </div>

        <div className="mt-3 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
          {draft.quarryItems.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No quarry rows added. Select Add Quarry to begin.
            </div>
          ) : (
            draft.quarryItems.map((item, idx) => (
              <div key={item.id} className="space-y-2 p-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateQuarry(item.id, { name: e.target.value })}
                    placeholder="Quarry (e.g. Pheasants)"
                    aria-label={`Quarry item ${idx + 1} name`}
                    className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
                  />
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={item.quantity}
                    onChange={(e) => updateQuarry(item.id, { quantity: e.target.value })}
                    placeholder="Qty"
                    aria-label={`Quarry item ${idx + 1} quantity`}
                    className="min-h-[42px] w-20 rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-right font-mono text-sm font-semibold text-zinc-900 tabular-nums placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => removeQuarry(item.id)}
                    aria-label={`Remove quarry row ${idx + 1}`}
                    className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-zinc-500 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <input
                  type="text"
                  value={item.note}
                  onChange={(e) => updateQuarry(item.id, { note: e.target.value })}
                  placeholder="Row note (optional)"
                  aria-label={`Quarry item ${idx + 1} note`}
                  className="min-h-[36px] w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-700 placeholder:text-zinc-400 focus:border-blue-700 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-300 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
                />
              </div>
            ))
          )}
        </div>

        {/* Totals & Shots */}
        <div className="mt-4 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-800/50">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">Total Bag</span>
            <span className="font-mono text-lg font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
              {metrics.totalBag}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-zinc-200 pt-3 sm:grid-cols-2 sm:items-end dark:border-zinc-700/80">
            <div>
              <label
                htmlFor="shot-count"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Shot Count
              </label>
              <input
                id="shot-count"
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.shotCount}
                onChange={(e) => updateField('shotCount', e.target.value)}
                placeholder="Blank if uncounted"
                className="mt-1.5 min-h-[42px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-900 tabular-nums placeholder:font-sans placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
              />
            </div>

            <label className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900">
              <div>
                <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Hit Average
                </span>
                <span className="block font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                  {metrics.numericShots !== null && metrics.totalBag > 0
                    ? metrics.shotAverageLabel ?? 'Hidden on card'
                    : 'N/A'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={draft.showShotAverage}
                disabled={metrics.numericShots === null}
                aria-label="Show hit average ratio on card"
                onChange={(e) => updateField('showShotAverage', e.target.checked)}
                className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 disabled:opacity-40 dark:border-zinc-600 dark:bg-zinc-950"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Notes & Weather */}
      <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
        <label
          htmlFor="day-notes"
          className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Notes
        </label>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Weather conditions, wind direction, standout drives, or memorable moments.
        </p>
        <textarea
          id="day-notes"
          rows={4}
          value={draft.dayNotes}
          onChange={(e) => updateField('dayNotes', e.target.value)}
          placeholder="e.g. Crisp morning, light SW breeze, strong pheasants off North Wood..."
          className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
        />
      </div>
    </div>
  );
};

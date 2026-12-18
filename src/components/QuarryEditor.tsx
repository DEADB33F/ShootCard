import React, { useMemo } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { CardDraft, QuarryEntry } from '../types/card';
import {
  checkDateWithinTwoDays,
  computeBagMetrics,
  formatTodayShootDate,
} from '../utils/cardLogic';

interface QuarryEditorProps {
  draft: CardDraft;
  onChange: (updater: (prev: CardDraft) => CardDraft) => void;
}

export const QuarryEditor: React.FC<QuarryEditorProps> = ({ draft, onChange }) => {
  const updateField = <K extends keyof CardDraft>(key: K, value: CardDraft[K]) => {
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
    const newId = `q-${Date.now()}`;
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
    () => checkDateWithinTwoDays(draft.eventDate),
    [draft.eventDate]
  );

  return (
    <div className="space-y-6">
      {/* Shoot Info */}
      <div className="space-y-4">
        <div>
          <label htmlFor="event-title" className="block text-xs font-semibold text-zinc-700">
            Shoot / Estate Name
          </label>
          <input
            id="event-title"
            type="text"
            value={draft.eventTitle}
            onChange={(e) => updateField('eventTitle', e.target.value)}
            placeholder="e.g. Abbey Wood Shoot"
            className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="event-date" className="block text-xs font-semibold text-zinc-700">
              Date
            </label>
            <input
              id="event-date"
              type="text"
              value={draft.eventDate}
              onChange={(e) => updateField('eventDate', e.target.value)}
              placeholder="Friday, 18 Dec 2026"
              className={`mt-1.5 min-h-[44px] w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 ${
                dateCheck.isWithinTwoDays
                  ? 'border-zinc-300 focus:border-blue-700 focus:ring-blue-700/15'
                  : 'border-amber-400 focus:border-amber-600 focus:ring-amber-500/20'
              }`}
            />
          </div>

          <div>
            <label htmlFor="event-location" className="block text-xs font-semibold text-zinc-700">
              Details
            </label>
            <input
              id="event-location"
              type="text"
              value={draft.locationOrHost}
              onChange={(e) => updateField('locationOrHost', e.target.value)}
              placeholder="eg. Beater's Day, Day #6, Family Day"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
        </div>

        {!dateCheck.isWithinTwoDays && dateCheck.message && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{dateCheck.message}</span>
            </div>
            <button
              type="button"
              onClick={() => updateField('eventDate', formatTodayShootDate())}
              className="min-h-[32px] rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
            >
              Set to Today
            </button>
          </div>
        )}
      </div>

      {/* Quarry Bag List */}
      <div className="border-t border-zinc-200 pt-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Bag / Quarry</h3>
          </div>
          <button
            type="button"
            onClick={addQuarry}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Quarry
          </button>
        </div>

        <div className="mt-3 space-y-2.5">
          {draft.quarryItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-6 text-center text-xs text-zinc-500">
              No quarry rows added. Tap Add Quarry to begin.
            </div>
          ) : (
            draft.quarryItems.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) => updateQuarry(item.id, { name: e.target.value })}
                    placeholder="Quarry (e.g. Pheasants)"
                    aria-label={`Quarry item ${idx + 1} name`}
                    className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={item.quantity}
                    onChange={(e) => updateQuarry(item.id, { quantity: e.target.value })}
                    placeholder="Qty"
                    aria-label={`Quarry item ${idx + 1} quantity`}
                    className="min-h-[44px] w-20 rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-right font-mono text-sm font-semibold text-zinc-900 tabular-nums placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeQuarry(item.id)}
                    aria-label={`Remove quarry row ${idx + 1}`}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <input
                  type="text"
                  value={item.note}
                  onChange={(e) => updateQuarry(item.id, { note: e.target.value })}
                  placeholder="Notes (optional)"
                  aria-label={`Quarry item ${idx + 1} note`}
                  className="mt-2 min-h-[38px] w-full rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                />
              </div>
            ))
          )}
        </div>

        {/* Totals & Shots */}
        <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-700">Total Bag</span>
            <span className="font-mono text-base font-bold text-zinc-900 tabular-nums">
              {metrics.totalBag}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-zinc-200 pt-3 sm:grid-cols-2 sm:items-end">
            <div>
              <label htmlFor="shot-count" className="block text-xs font-semibold text-zinc-700">
                Shots Fired
              </label>
              <input
                id="shot-count"
                type="number"
                min={0}
                inputMode="numeric"
                value={draft.shotCount}
                onChange={(e) => updateField('shotCount', e.target.value)}
                placeholder="Leave blank if uncounted"
                className="mt-1.5 min-h-[44px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 font-mono text-sm text-zinc-900 tabular-nums placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
              />
            </div>

            <div className="flex min-h-[44px] items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2">
              <div>
                <span className="block text-xs font-semibold text-zinc-800">Hit Average</span>
                <span className="block font-mono text-xs text-zinc-500 tabular-nums">
                  {metrics.numericShots !== null && metrics.totalBag > 0
                    ? metrics.shotAverageLabel ?? 'Hidden'
                    : 'Needs shots & bag'}
                </span>
              </div>
              <input
                type="checkbox"
                checked={draft.showShotAverage}
                disabled={metrics.numericShots === null}
                aria-label="Show hit average ratio on card"
                onChange={(e) => updateField('showShotAverage', e.target.checked)}
                className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 disabled:opacity-40"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Notes & Weather */}
      <div className="border-t border-zinc-200 pt-5">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="left-notes" className="block text-sm font-semibold text-zinc-900">
            Notes
          </label>
          <span className="text-xs text-zinc-500">Weather & noteworthy moments (optional)</span>
        </div>
        <textarea
          id="left-notes"
          rows={4}
          value={draft.leftNotes}
          onChange={(e) => updateField('leftNotes', e.target.value)}
          placeholder="Describe the weather, wind direction, standout drives, or memorable moments from the day..."
          className="mt-2 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
        />
      </div>
    </div>
  );
};

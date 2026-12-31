import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import type { ShootDayRecord } from '../types/gamebook';
import {
  computeBagMetrics,
  getRecordSeasonLabel,
  parseGunsList,
} from '../utils/gamebookLogic';

interface ViewerDayDetailProps {
  record: ShootDayRecord | null;
  onClose: () => void;
}

export const ViewerDayDetail: React.FC<ViewerDayDetailProps> = ({ record, onClose }) => {
  useEffect(() => {
    if (!record) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [record, onClose]);

  if (!record) return null;

  const season = getRecordSeasonLabel(record);
  const metrics = computeBagMetrics(
    record.draft.quarryItems,
    record.draft.shotCount,
    true
  );
  const guns = parseGunsList(record.draft.gunsListRaw);
  const dateLabel = record.draft.shootDate.trim() || record.updatedAt;
  const detailsLabel = record.draft.dayDetails.trim();
  const notesLabel = record.draft.dayNotes.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-day-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden dark:bg-zinc-700" />

        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="min-w-0">
            <h2
              id="viewer-day-title"
              className="text-lg font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {detailsLabel || dateLabel}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {detailsLabel ? `${dateLabel} · ${season}` : season}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shoot day details"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 pb-safe">
          {/* Headline stat strip */}
          <div className="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="p-3.5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Total Bag</div>
              <div className="mt-0.5 font-mono text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {metrics.totalBag}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Shots</div>
              <div className="mt-0.5 font-mono text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {metrics.numericShots !== null ? metrics.numericShots : '—'}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Average</div>
              <div className="mt-0.5 font-mono text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {metrics.shotAverageLabel ?? '—'}
              </div>
            </div>
            <div className="p-3.5">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Guns</div>
              <div className="mt-0.5 font-mono text-xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {guns.length}
              </div>
            </div>
          </div>

          {/* Quarry breakdown */}
          <div>
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Bag Breakdown
            </h3>
            {metrics.visibleItems.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                No quarry totals recorded for this day.
              </p>
            ) : (
              <div className="mt-2 overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                    <tr>
                      <th className="px-4 py-2.5">Quarry</th>
                      <th className="px-4 py-2.5">Notes</th>
                      <th className="px-4 py-2.5 text-right">Count</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                    {metrics.visibleItems.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                          {item.name.trim()}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {item.note.trim() || '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                          {item.numericQty}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-zinc-300 bg-zinc-50 font-semibold dark:border-zinc-700 dark:bg-zinc-950/60">
                      <td className="px-4 py-2.5 text-zinc-900 dark:text-zinc-100" colSpan={2}>
                        Total Head
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-zinc-900 tabular-nums dark:text-zinc-100">
                        {metrics.totalBag}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Notes */}
          {notesLabel && (
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Day Notes
              </h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                {notesLabel}
              </p>
            </div>
          )}

          {/* Guns roster */}
          {guns.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {record.draft.gunsHeader.trim() || 'Guns & Guests'} ({guns.length})
              </h3>
              <ul className="mt-2 grid grid-cols-1 gap-1.5 text-sm text-zinc-700 sm:grid-cols-2 dark:text-zinc-300">
                {guns.map((name, idx) => (
                  <li
                    key={`${name}-${idx}`}
                    className="flex items-center gap-2 border-b border-zinc-100 py-1.5 dark:border-zinc-800/80"
                  >
                    <span className="w-5 font-mono text-xs text-zinc-400 tabular-nums dark:text-zinc-500">
                      {idx + 1}.
                    </span>
                    <span className="truncate">{name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

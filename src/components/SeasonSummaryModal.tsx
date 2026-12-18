import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Printer, X } from 'lucide-react';
import type { SavedTemplate, SeasonSummaryReport } from '../types/card';
import {
  buildSeasonSummary,
  buildSeasonSummaryCsv,
  getCurrentSeason,
  getTemplateSeason,
  listAvailableSeasons,
  slugifySeasonLabel,
} from '../utils/cardLogic';

const ALL_SEASONS = '__all__';

interface SeasonSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedTemplates: SavedTemplate[];
  onPrintSummary: (report: SeasonSummaryReport) => void;
  onEditSavedDay: (id: string) => void;
  initialSeason?: string | null;
}

export const SeasonSummaryModal: React.FC<SeasonSummaryModalProps> = ({
  isOpen,
  onClose,
  savedTemplates,
  onPrintSummary,
  onEditSavedDay,
  initialSeason,
}) => {
  const availableSeasons = useMemo(
    () => listAvailableSeasons(savedTemplates),
    [savedTemplates]
  );

  const seasonCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const tpl of savedTemplates) {
      const season = getTemplateSeason(tpl);
      map.set(season, (map.get(season) ?? 0) + 1);
    }
    return map;
  }, [savedTemplates]);

  const resolveDefaultSeason = (): string => {
    if (initialSeason && (initialSeason === ALL_SEASONS || seasonCounts.has(initialSeason))) {
      return initialSeason;
    }
    const current = getCurrentSeason();
    if (seasonCounts.has(current)) return current;
    return availableSeasons[0] ?? ALL_SEASONS;
  };

  const [selectedSeason, setSelectedSeason] = useState<string>(resolveDefaultSeason);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(savedTemplates.map((t) => t.id))
  );

  // Reset selected season and checked days whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;
    const nextSeason = resolveDefaultSeason();
    setSelectedSeason(nextSeason);
    const matching =
      nextSeason === ALL_SEASONS
        ? savedTemplates
        : savedTemplates.filter((t) => getTemplateSeason(t) === nextSeason);
    setSelectedIds(new Set(matching.map((t) => t.id)));
  }, [isOpen, savedTemplates, initialSeason]);

  const seasonTemplates = useMemo(() => {
    if (selectedSeason === ALL_SEASONS) return savedTemplates;
    return savedTemplates.filter((t) => getTemplateSeason(t) === selectedSeason);
  }, [savedTemplates, selectedSeason]);

  const activeTemplates = useMemo(
    () => seasonTemplates.filter((t) => selectedIds.has(t.id)),
    [seasonTemplates, selectedIds]
  );

  const seasonLabel = selectedSeason === ALL_SEASONS ? 'All Seasons' : selectedSeason;
  const report = useMemo(
    () => buildSeasonSummary(activeTemplates, seasonLabel),
    [activeTemplates, seasonLabel]
  );

  if (!isOpen) return null;

  const handleSeasonChange = (nextSeason: string) => {
    setSelectedSeason(nextSeason);
    const matching =
      nextSeason === ALL_SEASONS
        ? savedTemplates
        : savedTemplates.filter((t) => getTemplateSeason(t) === nextSeason);
    setSelectedIds(new Set(matching.map((t) => t.id)));
  };

  const toggleDay = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (activeTemplates.length === seasonTemplates.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(seasonTemplates.map((t) => t.id)));
    }
  };

  const handleExportCsv = () => {
    const csv = buildSeasonSummaryCsv(report);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const seasonSlug = slugifySeasonLabel(seasonLabel);
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = seasonSlug
      ? `shoot-season-summary-${seasonSlug}.csv`
      : `shoot-season-summary-${dateStamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleEditDay = (id: string) => {
    onClose();
    onEditSavedDay(id);
  };

  const isViewingAll = selectedSeason === ALL_SEASONS;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="season-summary-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden" />

        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="season-summary-title" className="font-display text-lg font-semibold text-zinc-900">
              End-of-Season Summary
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {isViewingAll ? 'All saved seasons' : `${selectedSeason} season`} · Ready to print or export
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close season summary"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {savedTemplates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-6 py-10 text-center">
              <p className="text-sm font-medium text-zinc-900">No saved shoot days yet</p>
              <p className="mt-1 text-xs text-zinc-500">
                Save each day’s card under Saved Shoot Days to compile your season totals here.
              </p>
            </div>
          ) : (
            <>
              {/* Season Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3">
                <label
                  htmlFor="season-summary-select"
                  className="text-xs font-semibold text-zinc-700"
                >
                  Viewing Season
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    id="season-summary-select"
                    value={selectedSeason}
                    onChange={(e) => handleSeasonChange(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  >
                    {availableSeasons.map((season) => {
                      const count = seasonCounts.get(season) ?? 0;
                      return (
                        <option key={season} value={season}>
                          {season} ({count} {count === 1 ? 'day' : 'days'})
                        </option>
                      );
                    })}
                    {availableSeasons.length > 1 && (
                      <option value={ALL_SEASONS}>
                        All Seasons ({savedTemplates.length} days)
                      </option>
                    )}
                  </select>
                </div>
              </div>

              {/* Day Filter Checklist */}
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-zinc-700">
                    Included Shoot Days ({activeTemplates.length} of {seasonTemplates.length})
                  </span>
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    {activeTemplates.length === seasonTemplates.length
                      ? 'Deselect all'
                      : 'Select all'}
                  </button>
                </div>
                <div className="mt-2 grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 p-2 sm:grid-cols-2">
                  {seasonTemplates.map((tpl) => (
                    <label
                      key={tpl.id}
                      className="flex min-h-[38px] cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-1.5 text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={selectedIds.has(tpl.id)}
                        onChange={() => toggleDay(tpl.id)}
                        className="h-4 w-4 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
                      />
                      <span className="min-w-0 flex-1 truncate font-medium text-zinc-900">
                        {tpl.draft.eventTitle.trim() || tpl.name}
                      </span>
                      <span className="shrink-0 text-zinc-500">
                        {isViewingAll ? `${getTemplateSeason(tpl)} · ` : ''}
                        {tpl.draft.eventDate.trim() || tpl.updatedAt}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Top Summary Figures */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="text-xs text-zinc-500">Shoot Days</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                    {report.daysCount}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="text-xs text-zinc-500">
                    {isViewingAll ? 'Total Bag' : 'Season Bag'}
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                    {report.totalBag}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="text-xs text-zinc-500">
                    Total Shots ({report.countedDaysCount}d)
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                    {report.countedDaysCount > 0 ? report.totalShotsCounted : '—'}
                  </div>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5">
                  <div className="text-xs text-zinc-500">Overall Average</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums">
                    {report.seasonRatioLabel ?? '—'}
                  </div>
                </div>
              </div>

              {/* Quarry Totals Table */}
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Quarry Totals</h3>
                {report.quarryTotals.length === 0 ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    No quarry quantities recorded in selected shoot days.
                  </p>
                ) : (
                  <div className="mt-2 overflow-hidden rounded-xl border border-zinc-200">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-600">
                        <tr>
                          <th className="px-4 py-2.5">Quarry</th>
                          <th className="px-4 py-2.5 text-right">Days</th>
                          <th className="px-4 py-2.5 text-right">Total Bag</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 bg-white">
                        {report.quarryTotals.map((q) => (
                          <tr key={q.name}>
                            <td className="px-4 py-2.5 font-medium text-zinc-900">{q.name}</td>
                            <td className="px-4 py-2.5 text-right font-mono text-xs text-zinc-500 tabular-nums">
                              {q.daysRecorded}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold text-zinc-900 tabular-nums">
                              {q.total}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Day-by-Day Ledger */}
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Shoot Days Log</h3>
                <div className="mt-2 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                  {report.days.map((day) => (
                    <div key={day.id} className="p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-zinc-900">{day.title}</span>
                          <span className="ml-2 text-xs text-zinc-500">
                            {isViewingAll ? `${day.season} · ` : ''}
                            {day.date}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-zinc-700">
                            <span className="font-semibold text-zinc-900">Bag: {day.totalBag}</span>
                            {day.shots !== null && (
                              <span>
                                Shots: {day.shots}
                                {day.ratioLabel ? ` (${day.ratioLabel})` : ''}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleEditDay(day.id)}
                            aria-label={`Edit ${day.title}`}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shrink-0"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                        </div>
                      </div>
                      {day.quarrySummary && (
                        <div className="mt-1 text-xs text-zinc-600">{day.quarrySummary}</div>
                      )}
                      {day.notes && (
                        <div className="mt-1.5 text-xs leading-relaxed text-zinc-500">
                          {day.notes}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-zinc-200 px-6 py-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Close
          </button>
          <button
            type="button"
            disabled={report.daysCount === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={report.daysCount === 0}
            onClick={() => onPrintSummary(report)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print Summary
          </button>
        </div>
      </div>
    </div>
  );
};

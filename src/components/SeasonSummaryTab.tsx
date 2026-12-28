import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  ReleasedQuarryEntry,
  SeasonSummaryAppearance,
  SeasonSummaryReport,
  ShootDayRecord,
} from '../types/gamebook';
import {
  buildSeasonSummary,
  buildSeasonSummaryCsv,
  computeBagMetrics,
  formatReturnPercent,
  getWatermarkFilter,
  parseGunsList,
  slugifySeasonLabel,
} from '../utils/gamebookLogic';
import { SeasonBagChart } from './SeasonBagChart';
import { SeasonSummaryImageControls } from './SeasonSummaryImageControls';

interface SeasonSummaryTabProps {
  activeSeasonLabel: string;
  seasonDays: ShootDayRecord[];
  excludedDayIds: Set<string>;
  onToggleDayIncluded: (id: string) => void;
  onSetAllIncluded: (includeAll: boolean) => void;
  releasedEntries: ReleasedQuarryEntry[];
  onChangeReleasedEntries: (entries: ReleasedQuarryEntry[]) => void;
  regularGuns: string[];
  onChangeRegularGuns: (names: string[]) => void;
  appearance: SeasonSummaryAppearance;
  onChangeAppearance: (updater: (prev: SeasonSummaryAppearance) => SeasonSummaryAppearance) => void;
  onEditDay: (id: string) => void;
  onStartLoggingFirstDay: () => void;
  onPrintSummary: (report: SeasonSummaryReport) => void;
}

export const SeasonSummaryTab: React.FC<SeasonSummaryTabProps> = ({
  activeSeasonLabel,
  seasonDays,
  excludedDayIds,
  onToggleDayIncluded,
  onSetAllIncluded,
  releasedEntries,
  onChangeReleasedEntries,
  regularGuns,
  onChangeRegularGuns,
  appearance,
  onChangeAppearance,
  onEditDay,
  onStartLoggingFirstDay,
  onPrintSummary,
}) => {
  const headerImageSectionRef = useRef<HTMLDivElement | null>(null);
  const [headerOpenSignal, setHeaderOpenSignal] = useState(0);
  const [regularGunsText, setRegularGunsText] = useState<string>(() => regularGuns.join('\n'));

  useEffect(() => {
    const currentParsed = parseGunsList(regularGunsText);
    const matches =
      currentParsed.length === regularGuns.length &&
      currentParsed.every((name, idx) => name === regularGuns[idx]);
    if (!matches) {
      setRegularGunsText(regularGuns.join('\n'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSeasonLabel, regularGuns]);

  const handleJumpToHeaderImageUpload = () => {
    setHeaderOpenSignal((n) => n + 1);
    window.requestAnimationFrame(() => {
      headerImageSectionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });
  };

  const includedDays = useMemo(
    () => seasonDays.filter((day) => !excludedDayIds.has(day.id)),
    [seasonDays, excludedDayIds]
  );

  const report = useMemo(
    () => buildSeasonSummary(includedDays, activeSeasonLabel, releasedEntries),
    [includedDays, activeSeasonLabel, releasedEntries]
  );

  const suggestedSpecies = useMemo(() => {
    const existingKeys = new Set(
      releasedEntries.map((e) => e.name.trim().toLowerCase()).filter(Boolean)
    );
    const seen = new Set<string>();
    const out: string[] = [];
    for (const q of report.quarryTotals) {
      const key = q.name.trim().toLowerCase();
      if (!key || existingKeys.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push(q.name);
    }
    return out;
  }, [releasedEntries, report.quarryTotals]);

  const allIncluded = seasonDays.length > 0 && includedDays.length === seasonDays.length;
  const hasReleased = report.totalReleased !== null;

  // Both heading fields hold real selectable/editable text rather than non-selectable placeholders
  const headerTitleValue = appearance.headerTitle || activeSeasonLabel;
  const headerSubtitleValue = appearance.headerSubtitle;

  const handleAddReleasedEntry = (speciesName = '') => {
    const next: ReleasedQuarryEntry[] = [
      ...releasedEntries,
      {
        id: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: speciesName,
        quantity: '',
      },
    ];
    onChangeReleasedEntries(next);
  };

  const handleUpdateReleasedEntry = (
    id: string,
    patch: Partial<Pick<ReleasedQuarryEntry, 'name' | 'quantity'>>
  ) => {
    const next = releasedEntries.map((entry) =>
      entry.id === id ? { ...entry, ...patch } : entry
    );
    onChangeReleasedEntries(next);
  };

  const handleRemoveReleasedEntry = (id: string) => {
    onChangeReleasedEntries(releasedEntries.filter((entry) => entry.id !== id));
  };

  const handleExportCsv = () => {
    const csv = buildSeasonSummaryCsv(report);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const seasonSlug = slugifySeasonLabel(activeSeasonLabel);
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = seasonSlug
      ? `gamebook-summary-${seasonSlug}.csv`
      : `gamebook-summary-${dateStamp}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const showTrendChart = report.days.length >= 4;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      {/* Left Column: Season Summary Report + Shoot Log */}
      <div className="min-w-0 space-y-6">
        {/* Season Summary Report Card */}
        <section
          data-tour="summary-report"
          className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="space-y-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
            {/* Header image preview or ghost placeholder */}
            <div className="flex justify-center">
              {appearance.headerImageDataUrl ? (
                <div className="relative inline-flex max-w-full items-center justify-center rounded-xl border border-zinc-200 bg-white px-6 py-3 dark:border-zinc-700">
                  <button
                    type="button"
                    onClick={handleJumpToHeaderImageUpload}
                    aria-label="Change header image"
                    title="Click to jump to header image settings"
                    className="flex cursor-pointer items-center justify-center rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700/20"
                  >
                    <img
                      src={appearance.headerImageDataUrl}
                      alt="Season summary header"
                      referrerPolicy="no-referrer"
                      className="max-h-24 w-auto max-w-[260px] object-contain sm:max-h-28 sm:max-w-[320px]"
                      style={{
                        filter: getWatermarkFilter(appearance.headerImageTone),
                      }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeAppearance((prev) => ({ ...prev, headerImageDataUrl: null }))
                    }
                    aria-label="Remove header image"
                    title="Remove header image (stays in your saved images library)"
                    className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-200 bg-white/95 text-zinc-500 shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleJumpToHeaderImageUpload}
                  aria-label="Add header image"
                  title="Click to jump to header image upload"
                  className="flex h-20 w-full max-w-xs flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 text-zinc-400 transition-colors hover:border-zinc-400 hover:bg-zinc-100/80 hover:text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800/40 dark:text-zinc-500 dark:hover:border-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
                >
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  <span className="text-xs font-medium">Header image</span>
                </button>
              )}
            </div>

            <div className="min-w-0 space-y-2">
              <input
                type="text"
                value={headerTitleValue}
                onChange={(e) =>
                  onChangeAppearance((prev) => ({
                    ...prev,
                    headerTitle: e.target.value,
                  }))
                }
                aria-label="Report shoot name and year heading"
                title="Edit shoot name / year heading for printout"
                className="min-h-[46px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xl font-semibold text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 sm:text-2xl dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
              />

              <input
                type="text"
                value={headerSubtitleValue}
                onChange={(e) =>
                  onChangeAppearance((prev) => ({
                    ...prev,
                    headerSubtitle: e.target.value,
                  }))
                }
                aria-label="Report subheading"
                title="Edit subheading shown on the second line of the printout"
                className="min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-medium text-zinc-600 placeholder:font-normal placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
              />

              {seasonDays.length > 0 && (
                <p className="pt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {includedDays.length} of {seasonDays.length} days included
                </p>
              )}
            </div>
          </div>

          {seasonDays.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-6 py-12 text-center dark:border-zinc-700 dark:bg-zinc-950/50">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                No data logged for {activeSeasonLabel || 'this season'}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                Log a shoot day referencing this season or use the arrows above to switch to a previously saved season.
              </p>
              <button
                type="button"
                onClick={onStartLoggingFirstDay}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Log First Shoot Day
              </button>
            </div>
          ) : (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="p-4">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Shoot Days</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {report.daysCount}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Season Bag</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {report.totalBag}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">
                    Total Shots ({report.countedDaysCount}d)
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {report.countedDaysCount > 0 ? report.totalShotsCounted : '—'}
                  </div>
                </div>
                <div className="p-4">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Overall Average</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {report.seasonRatioLabel ?? '—'}
                  </div>
                </div>
              </div>

              {hasReleased && (
                <div className="grid grid-cols-2 divide-x divide-blue-200 overflow-hidden rounded-xl border border-blue-200 bg-blue-50/60 dark:divide-blue-900/60 dark:border-blue-900/60 dark:bg-blue-950/40">
                  <div className="p-4">
                    <div className="text-xs text-blue-800 dark:text-blue-300">Total Birds Released</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-blue-950 tabular-nums dark:text-blue-100">
                      {report.totalReleased}
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="text-xs text-blue-800 dark:text-blue-300">Overall Return</div>
                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-2xl font-bold text-blue-950 tabular-nums dark:text-blue-100">
                        {formatReturnPercent(report.overallReturnPercent) ?? '—'}
                      </span>
                      <span className="font-mono text-xs text-blue-800 tabular-nums dark:text-blue-300">
                        ({report.totalBag} / {report.totalReleased})
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Daily Bag Trend (shown when 4+ included days) */}
              {showTrendChart && (
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Daily Bag Trend
                  </h3>
                  <div className="mt-2">
                    <SeasonBagChart days={report.days} />
                  </div>
                </div>
              )}

              {/* Quarry Totals (always full width of the report card) */}
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Quarry Totals
                </h3>
                {report.quarryTotals.length === 0 ? (
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    No quarry quantities recorded for the selected shoot days.
                  </p>
                ) : (
                  <div className="mt-2 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                        <tr>
                          <th className="px-3.5 py-2.5">Quarry</th>
                          <th className="px-3.5 py-2.5 text-right">Days</th>
                          <th className="px-3.5 py-2.5 text-right">Shot</th>
                          {hasReleased && (
                            <>
                              <th className="px-3.5 py-2.5 text-right">Rel.</th>
                              <th className="px-3.5 py-2.5 text-right">Return</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                        {report.quarryTotals.map((q) => (
                          <tr key={q.name}>
                            <td className="px-3.5 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                              {q.name}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                              {q.daysRecorded}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                              {q.total}
                            </td>
                            {hasReleased && (
                              <>
                                <td className="px-3.5 py-2.5 text-right font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                                  {q.released !== null ? q.released : '—'}
                                </td>
                                <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-blue-800 tabular-nums dark:text-blue-400">
                                  {formatReturnPercent(q.returnPercent) ?? '—'}
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                        {hasReleased && (
                          <tr className="border-t border-zinc-300 bg-zinc-50 font-semibold dark:border-zinc-700 dark:bg-zinc-950/60">
                            <td className="px-3.5 py-2.5 text-zinc-900 dark:text-zinc-100">Total</td>
                            <td className="px-3.5 py-2.5 text-right font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                              {report.daysCount}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono text-zinc-900 tabular-nums dark:text-zinc-100">
                              {report.totalBag}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono text-zinc-700 tabular-nums dark:text-zinc-300">
                              {report.totalReleased}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono text-blue-800 tabular-nums dark:text-blue-400">
                              {formatReturnPercent(report.overallReturnPercent) ?? '—'}
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Separate Shoot Log Section */}
        {seasonDays.length > 0 && (
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Shoot Log ({includedDays.length} of {seasonDays.length} included)
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Uncheck a day to exclude it from the season totals
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSetAllIncluded(!allIncluded)}
                className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap dark:text-blue-400"
              >
                {allIncluded ? 'Deselect all' : 'Select all'}
              </button>
            </div>

            <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {seasonDays.map((record) => {
                const isIncluded = !excludedDayIds.has(record.id);
                const metrics = computeBagMetrics(
                  record.draft.quarryItems,
                  record.draft.shotCount,
                  true
                );
                const gunsCount = parseGunsList(record.draft.gunsListRaw).length;
                const quarrySummary = metrics.visibleItems
                  .map((q) => `${q.name.trim()} ${q.numericQty}`)
                  .join(', ');

                return (
                  <div
                    key={record.id}
                    className={`flex items-start gap-3 p-4 transition-colors ${
                      isIncluded
                        ? 'bg-white dark:bg-zinc-900'
                        : 'bg-zinc-50/70 opacity-65 dark:bg-zinc-950/50'
                    }`}
                  >
                    <label className="mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center">
                      <input
                        type="checkbox"
                        checked={isIncluded}
                        onChange={() => onToggleDayIncluded(record.id)}
                        aria-label={`Include ${record.draft.shootDate || record.updatedAt} in season summary`}
                        className="h-4.5 w-4.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-800"
                      />
                    </label>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {record.draft.shootDate.trim() || record.updatedAt}
                          </span>
                          {record.draft.dayDetails.trim() && (
                            <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
                              {record.draft.dayDetails.trim()}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-zinc-700 tabular-nums dark:text-zinc-300">
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              Bag {metrics.totalBag}
                            </span>
                            {metrics.numericShots !== null && (
                              <>
                                <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                                  ·
                                </span>
                                <span>
                                  Shots {metrics.numericShots}
                                  {metrics.shotAverageLabel ? ` (${metrics.shotAverageLabel})` : ''}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-600">
                              ·
                            </span>
                            <span>
                              {gunsCount} {gunsCount === 1 ? 'gun' : 'guns'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onEditDay(record.id)}
                            aria-label={`Edit shoot day ${record.draft.shootDate || record.updatedAt}`}
                            className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </button>
                        </div>
                      </div>

                      {quarrySummary && (
                        <div className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {quarrySummary}
                        </div>
                      )}
                      {record.draft.dayNotes.trim() && (
                        <div className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-500">
                          {record.draft.dayNotes.trim()}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Right Column: Summary Settings (always visible even when 0 days logged) */}
      <aside className="min-w-0 space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Summary Settings
          </h2>
        </div>

        {/* Birds Released */}
        <div data-tour="released-birds">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Birds Released ({activeSeasonLabel})
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Used to calculate return percentages
          </p>

          <div className="mt-3 space-y-2.5">
            {suggestedSpecies.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Quick add:
                </span>
                {suggestedSpecies.map((species) => (
                  <button
                    key={species}
                    type="button"
                    onClick={() => handleAddReleasedEntry(species)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    {species}
                  </button>
                ))}
              </div>
            )}

            {releasedEntries.map((entry) => (
              <div key={entry.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={entry.name}
                  onChange={(e) =>
                    handleUpdateReleasedEntry(entry.id, { name: e.target.value })
                  }
                  placeholder="Species (e.g. Pheasants)"
                  aria-label="Released quarry species"
                  className="min-h-[42px] min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={1}
                  value={entry.quantity}
                  onChange={(e) =>
                    handleUpdateReleasedEntry(entry.id, { quantity: e.target.value })
                  }
                  placeholder="Released"
                  aria-label={`Number of ${entry.name || 'species'} released`}
                  className="min-h-[42px] w-28 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-right font-mono text-sm font-semibold text-zinc-900 tabular-nums placeholder:font-sans placeholder:font-normal placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 sm:w-32 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveReleasedEntry(entry.id)}
                  aria-label={`Remove ${entry.name || 'released species'}`}
                  className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-red-50 hover:text-red-700 dark:text-zinc-500 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => handleAddReleasedEntry('')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Released Species
            </button>
          </div>
        </div>

        {/* Regular Guns / Syndicate Members */}
        <div
          data-tour="regular-guns"
          className="border-t border-zinc-200 pt-5 dark:border-zinc-800"
        >
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Regular Guns ({activeSeasonLabel})
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            One name per line or comma-separated
          </p>

          <div className="mt-3 space-y-3">
            <textarea
              rows={5}
              value={regularGunsText}
              onChange={(e) => {
                const nextText = e.target.value;
                setRegularGunsText(nextText);
                onChangeRegularGuns(parseGunsList(nextText));
              }}
              placeholder="Joe Bloggs&#10;John Smith"
              aria-label="Regular guns this season"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
            />

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={appearance.showRegularGunsOnPrint}
                onChange={(e) =>
                  onChangeAppearance((prev) => ({
                    ...prev,
                    showRegularGunsOnPrint: e.target.checked,
                  }))
                }
                className="h-4.5 w-4.5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-800"
              />
              <span>Show on season summary</span>
            </label>

            {regularGuns.length > 0 && appearance.showRegularGunsOnPrint && (
              <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                {regularGuns.join('  •  ')}
              </p>
            )}
          </div>
        </div>

        {/* Header Image & Watermark Settings */}
        <div
          data-tour="summary-images"
          className="border-t border-zinc-200 pt-5 dark:border-zinc-800"
        >
          <SeasonSummaryImageControls
            appearance={appearance}
            onChange={onChangeAppearance}
            headerSectionRef={headerImageSectionRef}
            headerOpenSignal={headerOpenSignal}
          />
        </div>

        {/* Export CSV tucked cleanly at the bottom */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
          <button
            type="button"
            disabled={report.daysCount === 0}
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </aside>
    </div>
  );
};

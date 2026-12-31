import React from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Printer,
  Shuffle,
} from 'lucide-react';
import type {
  CardFontStyle,
  GeneratedShootCard,
  PaperPresetId,
  PaperSpec,
  PrintSelectionMode,
  ShootDayDraft,
  ShootDayRecord,
} from '../types/gamebook';
import { PAPER_SPECS, resolvePrintPages, toggleSwapPanesDraft } from '../utils/gamebookLogic';
import { DaySelector } from './DaySelector';
import { ScaledCardPreview } from './ScaledCardPreview';
import { WatermarkControls, type WatermarkFocusSignal } from './WatermarkControls';

const MAX_BLANK_COPIES = 200;

interface ShootCardsTabProps {
  draft: ShootDayDraft;
  onChangeDraft: (updater: (prev: ShootDayDraft) => ShootDayDraft) => void;
  seasonLabel: string;
  seasonDays: ShootDayRecord[];
  editingDayId: string | null;
  onSelectDay: (id: string) => void;
  spec: PaperSpec;
  hasGunNames: boolean;
  cards: GeneratedShootCard[];
  previewCard: GeneratedShootCard;
  previewIndex: number;
  onChangePreviewIndex: (idx: number) => void;
  onReshuffle: () => void;
  printMode: PrintSelectionMode;
  onChangePrintMode: (mode: PrintSelectionMode) => void;
  singlePage: number;
  onChangeSinglePage: (page: number) => void;
  rangeText: string;
  onChangeRangeText: (val: string) => void;
  blankCopyCount: number;
  onChangeBlankCopyCount: (count: number) => void;
  isDaySaved: boolean;
  isEditingSavedDay: boolean;
  onSaveDay: () => void;
  onPrintCards: () => void;
  watermarkFocusSignal?: WatermarkFocusSignal | null;
}

export const ShootCardsTab: React.FC<ShootCardsTabProps> = ({
  draft,
  onChangeDraft,
  seasonLabel,
  seasonDays,
  editingDayId,
  onSelectDay,
  spec,
  hasGunNames,
  cards,
  previewCard,
  previewIndex,
  onChangePreviewIndex,
  onReshuffle,
  printMode,
  onChangePrintMode,
  singlePage,
  onChangeSinglePage,
  rangeText,
  onChangeRangeText,
  blankCopyCount,
  onChangeBlankCopyCount,
  isDaySaved,
  isEditingSavedDay,
  onSaveDay,
  onPrintCards,
  watermarkFocusSignal = null,
}) => {
  const totalPages = Math.max(1, cards.length);
  const safeCopyCount = Math.max(1, Math.min(MAX_BLANK_COPIES, Math.floor(blankCopyCount) || 1));
  const resolution = resolvePrintPages(printMode, singlePage, rangeText, cards.length);
  const selectedCopies = resolution.pages.map((p) => cards[p - 1]).filter(Boolean);
  const printCount = hasGunNames ? (resolution.valid ? selectedCopies.length : 0) : safeCopyCount;
  const canPrint = hasGunNames ? resolution.valid : safeCopyCount >= 1;

  const setClampedCopies = (next: number) => {
    onChangeBlankCopyCount(Math.max(1, Math.min(MAX_BLANK_COPIES, Math.floor(next) || 1)));
  };

  return (
    <div className="space-y-5">
      {/* Saved-Day Selector (flick between days without editing controls) */}
      <div className="flex justify-center rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
        <DaySelector
          seasonDays={seasonDays}
          editingDayId={editingDayId}
          onSelectDay={onSelectDay}
          className="sm:max-w-xl"
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      {/* Preview Column (top on mobile, sticky left on wide screens) */}
      <section
        data-tour="card-preview"
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 lg:sticky lg:top-24 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Card Preview
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {spec.shortLabel}
              {hasGunNames
                ? ` · ${cards.length} personalized ${cards.length === 1 ? 'card' : 'cards'}`
                : ' · No guns listed'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={Boolean(draft.swapPanes)}
              onClick={() => onChangeDraft(toggleSwapPanesDraft)}
              title="Swap day info and guns panels (including watermarks)"
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                draft.swapPanes
                  ? 'border-blue-700 bg-blue-50 text-blue-800 hover:bg-blue-100 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950'
                  : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              Swap Panes
            </button>
            {hasGunNames && (
              <button
                type="button"
                onClick={onReshuffle}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                Reshuffle
              </button>
            )}
          </div>
        </div>

        {/* Live scaled card — physical paper stays pure white */}
        <div className="rounded-xl bg-zinc-100 p-4 sm:p-6 dark:bg-zinc-950/70">
          <ScaledCardPreview
            draft={draft}
            seasonLabel={seasonLabel}
            spec={spec}
            card={previewCard}
          />
        </div>

        {/* Copy browser */}
        {hasGunNames && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-800/50">
            <button
              type="button"
              disabled={previewIndex <= 0}
              onClick={() => onChangePreviewIndex(Math.max(0, previewIndex - 1))}
              aria-label="Previous card preview"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-zinc-700 hover:bg-white disabled:opacity-35 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0 text-center">
              <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {previewCard.recipientName}
              </div>
              <div className="font-mono text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                Card {previewIndex + 1} of {totalPages}
              </div>
            </div>
            <button
              type="button"
              disabled={previewIndex >= cards.length - 1}
              onClick={() => onChangePreviewIndex(Math.min(cards.length - 1, previewIndex + 1))}
              aria-label="Next card preview"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-zinc-700 hover:bg-white disabled:opacity-35 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {!isDaySaved && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <span>
              {isEditingSavedDay
                ? 'Unsaved edits on this shoot day.'
                : 'Save this day so it appears in your Season Summary.'}
            </span>
            <button
              type="button"
              onClick={onSaveDay}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-700 dark:bg-zinc-900 dark:text-amber-200 dark:hover:bg-amber-950"
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              {isEditingSavedDay ? 'Save Changes' : 'Save New'}
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={!canPrint}
          onClick={onPrintCards}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-zinc-300 dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print Cards ({printCount})
        </button>
      </section>

      {/* Right Column: Card & Print Settings + Separate Panel Watermarks Pane */}
      <div className="space-y-6">
        <section
          data-tour="card-settings"
          className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Card & Print Settings
            </h2>
          </div>

          {/* Copies / Page Range */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Copies & Page Range
            </h3>
            {hasGunNames ? (
              <>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => onChangePrintMode('all')}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      printMode === 'all'
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    All ({cards.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePrintMode('single')}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      printMode === 'single'
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    Single Card
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePrintMode('range')}
                    className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      printMode === 'range'
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    Page Range
                  </button>
                </div>

                {printMode === 'single' && (
                  <div>
                    <label
                      htmlFor="single-card-select"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Select Card Copy
                    </label>
                    <select
                      id="single-card-select"
                      value={singlePage}
                      onChange={(e) => onChangeSinglePage(Number(e.target.value))}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                    >
                      {cards.map((card) => (
                        <option key={card.copyNumber} value={card.copyNumber}>
                          Card {card.copyNumber} — {card.recipientName}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {printMode === 'range' && (
                  <div>
                    <label
                      htmlFor="page-range-input"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Page Range (1–{cards.length})
                    </label>
                    <input
                      id="page-range-input"
                      type="text"
                      value={rangeText}
                      onChange={(e) => onChangeRangeText(e.target.value)}
                      placeholder={`e.g. 1-${Math.min(4, cards.length)} or 2, 5-7`}
                      className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 font-mono text-sm text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500"
                    />
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Separate pages or ranges with commas (e.g. 1-3, 6, 8-10).
                    </p>
                  </div>
                )}

                {!resolution.valid ? (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
                      aria-hidden="true"
                    />
                    <span>{resolution.error}</span>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Ready to print{' '}
                    <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {selectedCopies.length}
                    </span>{' '}
                    {selectedCopies.length === 1 ? 'card' : 'cards'}
                    {selectedCopies.length <= 4
                      ? `: ${selectedCopies.map((c) => c.recipientName).join(', ')}`
                      : ''}
                  </p>
                )}
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-800/50">
                <div>
                  <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    Number of Copies
                  </span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    Prints identical cards with no gun list
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setClampedCopies(safeCopyCount - 1)}
                    disabled={safeCopyCount <= 1}
                    aria-label="Decrease copy count"
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={MAX_BLANK_COPIES}
                    step={1}
                    value={safeCopyCount}
                    aria-label="Number of copies to print"
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      setClampedCopies(Number.isNaN(parsed) ? 1 : parsed);
                    }}
                    className="min-h-[40px] w-20 rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-center font-mono text-sm font-semibold text-zinc-900 tabular-nums focus:border-blue-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setClampedCopies(safeCopyCount + 1)}
                    disabled={safeCopyCount >= MAX_BLANK_COPIES}
                    aria-label="Increase copy count"
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Paper Size */}
          <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Card Stock & Paper Size
            </h3>
            <div className="mt-3 space-y-2">
              {(Object.keys(PAPER_SPECS) as PaperPresetId[]).map((presetKey) => {
                const option = PAPER_SPECS[presetKey];
                const active = draft.paperPreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => onChangeDraft((prev) => ({ ...prev, paperPreset: presetKey }))}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/40'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/40 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {option.label}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          active
                            ? 'text-blue-700 dark:text-blue-400'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {active ? 'Selected' : 'Select'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Style */}
          <div className="border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Font Style
            </span>
            <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
              {(
                [
                  { id: 'editorial', label: 'Traditional', fontClass: 'font-display' },
                  { id: 'clean', label: 'Modern', fontClass: 'font-sans' },
                ] as { id: CardFontStyle; label: string; fontClass: string }[]
              ).map((styleOption) => (
                <button
                  key={styleOption.id}
                  type="button"
                  onClick={() =>
                    onChangeDraft((prev) => ({ ...prev, fontStyle: styleOption.id }))
                  }
                  className={`min-h-[40px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${styleOption.fontClass} ${
                    draft.fontStyle === styleOption.id
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {styleOption.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fold Line & Gun Panel Presentation */}
          <div className="space-y-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
              <div>
                <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Show center fold line
                </span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                  Applies to both the live preview and printed cards
                </span>
              </div>
              <input
                type="checkbox"
                checked={draft.showFoldLine}
                onChange={(e) =>
                  onChangeDraft((prev) => ({ ...prev, showFoldLine: e.target.checked }))
                }
                className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-950"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
              <div>
                <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Emphasize cardholder’s name
                </span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                  Bold the recipient name above a hairline divider
                </span>
              </div>
              <input
                type="checkbox"
                checked={draft.highlightTopName}
                onChange={(e) =>
                  onChangeDraft((prev) => ({ ...prev, highlightTopName: e.target.checked }))
                }
                className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-950"
              />
            </label>

            <div>
              <label
                htmlFor="guns-header"
                className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                {draft.swapPanes ? 'Left Panel Heading' : 'Right Panel Heading'}
              </label>
              <input
                id="guns-header"
                type="text"
                value={draft.gunsHeader}
                onChange={(e) =>
                  onChangeDraft((prev) => ({ ...prev, gunsHeader: e.target.value }))
                }
                placeholder="Guns & Guests"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
              />
            </div>
          </div>
        </section>

        {/* Standalone Panel Watermarks Pane */}
        <section
          data-tour="card-watermarks"
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Panel Watermarks
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Pick from the example library or upload custom images.
            </p>
          </div>
          <WatermarkControls
            draft={draft}
            onChange={onChangeDraft}
            focusSignal={watermarkFocusSignal}
            hideHeading
          />
        </section>
      </div>
      </div>
    </div>
  );
};

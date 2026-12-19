import React from 'react';
import { AlertCircle, BookmarkPlus, Check, Minus, Plus, Printer, X } from 'lucide-react';
import type { GeneratedCardCopy, PaperSpec, PrintSelectionMode } from '../types/card';
import { resolvePrintPages } from '../utils/cardLogic';

const MAX_BLANK_COPIES = 200;

interface PrintConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPrint: () => void;
  hasGunNames: boolean;
  blankCopyCount: number;
  onChangeBlankCopyCount: (count: number) => void;
  deck: GeneratedCardCopy[];
  spec: PaperSpec;
  printMode: PrintSelectionMode;
  onChangePrintMode: (mode: PrintSelectionMode) => void;
  singlePage: number;
  onChangeSinglePage: (page: number) => void;
  rangeText: string;
  onChangeRangeText: (val: string) => void;
  showFoldGuideInPrint: boolean;
  onToggleFoldGuideInPrint: (checked: boolean) => void;
  isDaySaved: boolean;
  isEditingSavedDay: boolean;
  onSaveDay: () => void;
}

export const PrintConfirmModal: React.FC<PrintConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirmPrint,
  hasGunNames,
  blankCopyCount,
  onChangeBlankCopyCount,
  deck,
  spec,
  printMode,
  onChangePrintMode,
  singlePage,
  onChangeSinglePage,
  rangeText,
  onChangeRangeText,
  showFoldGuideInPrint,
  onToggleFoldGuideInPrint,
  isDaySaved,
  isEditingSavedDay,
  onSaveDay,
}) => {
  if (!isOpen) return null;

  const totalPages = deck.length;
  const safeCopyCount = Math.max(1, Math.min(MAX_BLANK_COPIES, Math.floor(blankCopyCount) || 1));
  const resolution = resolvePrintPages(printMode, singlePage, rangeText, totalPages);
  const selectedCopies = resolution.pages
    .map((p) => deck[p - 1])
    .filter(Boolean);
  const confirmCount = hasGunNames ? (resolution.valid ? selectedCopies.length : 0) : safeCopyCount;
  const canConfirm = hasGunNames ? resolution.valid : safeCopyCount >= 1;

  const setClampedCopies = (next: number) => {
    onChangeBlankCopyCount(Math.max(1, Math.min(MAX_BLANK_COPIES, Math.floor(next) || 1)));
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-confirm-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white shadow-2xl sm:rounded-2xl">
        {/* Drag handle affordance for mobile */}
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-zinc-300 sm:hidden" />

        <div className="flex items-start justify-between gap-4 border-b border-zinc-200 px-6 py-4">
          <div>
            <h2 id="print-confirm-title" className="text-lg font-semibold text-zinc-900">
              Confirm & Print Cards
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {hasGunNames
                ? `${spec.label} · ${totalPages} personalized ${totalPages === 1 ? 'copy' : 'copies'} generated`
                : `${spec.label} · No gun names listed`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close print confirmation"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto px-6 py-5">
          {/* Save Day Reminder */}
          {!isDaySaved ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <BookmarkPlus className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  {isEditingSavedDay
                    ? 'You have unsaved changes to this shoot day.'
                    : 'Remember to save this day so it’s included in your Season Summary.'}
                </span>
              </div>
              <button
                type="button"
                onClick={onSaveDay}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                {isEditingSavedDay ? 'Update Day' : 'Save Day'}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
              <Check className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>Day saved to your Season Log.</span>
            </div>
          )}

          {hasGunNames ? (
            <>
              {/* Print Selection Mode */}
              <div>
                <span className="block text-xs font-semibold text-zinc-700">
                  Pages to Print
                </span>
                <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-100 p-1">
                  <button
                    type="button"
                    onClick={() => onChangePrintMode('all')}
                    className={`min-h-[42px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      printMode === 'all'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    All ({totalPages})
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePrintMode('single')}
                    className={`min-h-[42px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      printMode === 'single'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Single Card
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePrintMode('range')}
                    className={`min-h-[42px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      printMode === 'range'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    Page Range
                  </button>
                </div>
              </div>

              {printMode === 'single' && (
                <div>
                  <label htmlFor="single-card-select" className="block text-xs font-semibold text-zinc-700">
                    Choose Card Copy
                  </label>
                  <select
                    id="single-card-select"
                    value={singlePage}
                    onChange={(e) => onChangeSinglePage(Number(e.target.value))}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  >
                    {deck.map((card) => (
                      <option key={card.copyNumber} value={card.copyNumber}>
                        Page {card.copyNumber} — {card.recipientName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {printMode === 'range' && (
                <div>
                  <label htmlFor="page-range-input" className="block text-xs font-semibold text-zinc-700">
                    Enter Page Range (1–{totalPages})
                  </label>
                  <input
                    id="page-range-input"
                    type="text"
                    value={rangeText}
                    onChange={(e) => onChangeRangeText(e.target.value)}
                    placeholder={`e.g. 1-${Math.min(4, totalPages)} or 2, 5-7`}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 font-mono text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-zinc-500">
                    Separate pages or ranges with commas (for example: 1-3, 6, 8-10).
                  </p>
                </div>
              )}

              {/* Error or Summary Readout */}
              {!resolution.valid ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{resolution.error}</span>
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-900">
                    <span>Ready to Send to Printer</span>
                    <span className="font-mono tabular-nums text-blue-700">
                      {selectedCopies.length} {selectedCopies.length === 1 ? 'page' : 'pages'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                    {selectedCopies.length <= 5
                      ? selectedCopies.map((c) => `#${c.copyNumber} ${c.recipientName}`).join(', ')
                      : `${selectedCopies
                          .slice(0, 3)
                          .map((c) => `#${c.copyNumber} ${c.recipientName}`)
                          .join(', ')} and ${selectedCopies.length - 3} more`}
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="blank-copy-count" className="block text-xs font-semibold text-zinc-700">
                  Number of Copies
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setClampedCopies(safeCopyCount - 1)}
                    disabled={safeCopyCount <= 1}
                    aria-label="Decrease copy count"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="blank-copy-count"
                    type="number"
                    min={1}
                    max={MAX_BLANK_COPIES}
                    step={1}
                    value={safeCopyCount}
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
                      setClampedCopies(Number.isNaN(parsed) ? 1 : parsed);
                    }}
                    className="min-h-[44px] w-28 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-center font-mono text-base font-semibold text-zinc-900 tabular-nums focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                  />
                  <button
                    type="button"
                    onClick={() => setClampedCopies(safeCopyCount + 1)}
                    disabled={safeCopyCount >= MAX_BLANK_COPIES}
                    aria-label="Increase copy count"
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-900">
                  <span>Ready to Send to Printer</span>
                  <span className="font-mono tabular-nums text-blue-700">
                    {safeCopyCount} {safeCopyCount === 1 ? 'copy' : 'copies'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                  {safeCopyCount === 1
                    ? 'Printing 1 copy of this card (no gun names listed).'
                    : `Printing ${safeCopyCount} identical copies of this card (no gun names listed).`}
                </p>
              </div>
            </div>
          )}

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 border-t border-zinc-200 pt-4">
            <div>
              <span className="block text-sm font-medium text-zinc-900">
                Print faint center fold mark
              </span>
              <span className="block text-xs text-zinc-500">
                Leave off when feeding pre-scored stock
              </span>
            </div>
            <input
              type="checkbox"
              checked={showFoldGuideInPrint}
              onChange={(e) => onToggleFoldGuideInPrint(e.target.checked)}
              className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-zinc-200 px-6 py-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Back to Preview
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={onConfirmPrint}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-zinc-300 sm:flex-initial"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <Check className="hidden h-4 w-4 sm:inline" aria-hidden="true" />
            Confirm & Print ({confirmCount})
          </button>
        </div>
      </div>
    </div>
  );
};

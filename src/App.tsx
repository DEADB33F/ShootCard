import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  Pencil,
  Printer,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { NamesEditor } from './components/NamesEditor';
import { PrintConfirmModal } from './components/PrintConfirmModal';
import { PrintDeck } from './components/PrintDeck';
import { OfflineIndicator, PWAInstallButton } from './components/PWAStatus';
import { QuarryEditor } from './components/QuarryEditor';
import { ScaledCardPreview } from './components/ScaledCardPreview';
import { SeasonSummaryModal } from './components/SeasonSummaryModal';
import { SeasonSummaryPrintSheet } from './components/SeasonSummaryPrintSheet';
import { WatermarkControls } from './components/WatermarkControls';
import type {
  CardDraft,
  CardFontStyle,
  PaperPresetId,
  PrintSelectionMode,
  SavedTemplate,
  SeasonSummaryReport,
} from './types/card';
import {
  checkDateWithinTwoDays,
  computeBagMetrics,
  DEFAULT_CARD_DRAFT,
  formatTodayShootDate,
  generatePersonalizedDeck,
  PAPER_SPECS,
  parseNamesList,
  resolvePrintPages,
} from './utils/cardLogic';

const DRAFT_STORAGE_KEY = 'cardpress_current_draft_v1';
const TEMPLATES_STORAGE_KEY = 'cardpress_saved_templates_v1';
const EDITING_ID_STORAGE_KEY = 'cardpress_editing_saved_id_v1';

type StudioTab = 'bag' | 'names' | 'setup';
type MobileView = 'bag' | 'names' | 'preview' | 'settings';

function normalizePaperPreset(raw: unknown): PaperPresetId {
  if (raw === 'a6' || raw === 'a6_flat') return 'a6';
  if (raw === 'a5' || raw === 'a5_folded_a6') return 'a5';
  return DEFAULT_CARD_DRAFT.paperPreset;
}

function sanitizeDraft(rawDraft: Partial<CardDraft>): CardDraft {
  return {
    ...DEFAULT_CARD_DRAFT,
    ...rawDraft,
    paperPreset: normalizePaperPreset(rawDraft.paperPreset),
    quarryItems: Array.isArray(rawDraft.quarryItems)
      ? rawDraft.quarryItems
      : DEFAULT_CARD_DRAFT.quarryItems,
    shotCount:
      typeof rawDraft.shotCount === 'string'
        ? rawDraft.shotCount
        : DEFAULT_CARD_DRAFT.shotCount,
    showShotAverage:
      typeof rawDraft.showShotAverage === 'boolean'
        ? rawDraft.showShotAverage
        : DEFAULT_CARD_DRAFT.showShotAverage,
    leftWatermarkDataUrl:
      typeof rawDraft.leftWatermarkDataUrl === 'string'
        ? rawDraft.leftWatermarkDataUrl
        : null,
    leftWatermarkOpacity:
      typeof rawDraft.leftWatermarkOpacity === 'number'
        ? rawDraft.leftWatermarkOpacity
        : DEFAULT_CARD_DRAFT.leftWatermarkOpacity,
    useSameWatermarkOnBoth:
      typeof rawDraft.useSameWatermarkOnBoth === 'boolean'
        ? rawDraft.useSameWatermarkOnBoth
        : DEFAULT_CARD_DRAFT.useSameWatermarkOnBoth,
    rightWatermarkDataUrl:
      typeof rawDraft.rightWatermarkDataUrl === 'string'
        ? rawDraft.rightWatermarkDataUrl
        : null,
    rightWatermarkOpacity:
      typeof rawDraft.rightWatermarkOpacity === 'number'
        ? rawDraft.rightWatermarkOpacity
        : DEFAULT_CARD_DRAFT.rightWatermarkOpacity,
  };
}

function loadInitialDraft(): CardDraft {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_CARD_DRAFT;
    const parsed = JSON.parse(raw) as Partial<CardDraft>;
    if (!Array.isArray(parsed.quarryItems)) {
      return DEFAULT_CARD_DRAFT;
    }
    return sanitizeDraft(parsed);
  } catch {
    return DEFAULT_CARD_DRAFT;
  }
}

function loadSavedTemplates(): SavedTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedTemplate[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && t.draft && Array.isArray(t.draft.quarryItems))
      .map((t) => ({ ...t, draft: sanitizeDraft(t.draft) }));
  } catch {
    return [];
  }
}

function loadInitialEditingId(): string | null {
  try {
    const id = localStorage.getItem(EDITING_ID_STORAGE_KEY);
    return id && id.trim().length > 0 ? id : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [draft, setDraft] = useState<CardDraft>(loadInitialDraft);
  const [savedTemplates, setSavedTemplates] = useState<SavedTemplate[]>(loadSavedTemplates);
  const [editingSavedDayId, setEditingSavedDayId] = useState<string | null>(loadInitialEditingId);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [desktopTab, setDesktopTab] = useState<StudioTab>('bag');
  const [mobileView, setMobileView] = useState<MobileView>('bag');

  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Date.now() % 1000000));
  const [previewIndex, setPreviewIndex] = useState<number>(0);

  // Print confirmation & page selection state (defaults to 'all')
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [printMode, setPrintMode] = useState<PrintSelectionMode>('all');
  const [singlePage, setSinglePage] = useState<number>(1);
  const [rangeText, setRangeText] = useState<string>('1-4');

  // Season summary & print mode switching
  const [isSeasonModalOpen, setIsSeasonModalOpen] = useState<boolean>(false);
  const [seasonPrintReport, setSeasonPrintReport] = useState<SeasonSummaryReport | null>(null);

  // Persist last-used draft immediately whenever any field changes
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  useEffect(() => {
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(savedTemplates));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedTemplates]);

  useEffect(() => {
    try {
      if (editingSavedDayId) {
        localStorage.setItem(EDITING_ID_STORAGE_KEY, editingSavedDayId);
      } else {
        localStorage.removeItem(EDITING_ID_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [editingSavedDayId]);

  useEffect(() => {
    const handleAfterPrint = () => {
      setSeasonPrintReport(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  const parsedNames = useMemo(() => parseNamesList(draft.namesRaw), [draft.namesRaw]);
  const spec = PAPER_SPECS[draft.paperPreset];

  const deck = useMemo(
    () => generatePersonalizedDeck(parsedNames, shuffleSeed),
    [parsedNames, shuffleSeed]
  );

  const bagMetrics = useMemo(
    () => computeBagMetrics(draft.quarryItems, draft.shotCount, draft.showShotAverage),
    [draft.quarryItems, draft.shotCount, draft.showShotAverage]
  );

  const dateCheck = useMemo(
    () => checkDateWithinTwoDays(draft.eventDate),
    [draft.eventDate]
  );

  const activeSavedTemplate = useMemo(
    () => savedTemplates.find((t) => t.id === editingSavedDayId) ?? null,
    [savedTemplates, editingSavedDayId]
  );

  const isDaySaved = useMemo(() => {
    if (!activeSavedTemplate) return false;
    return JSON.stringify(activeSavedTemplate.draft) === JSON.stringify(draft);
  }, [activeSavedTemplate, draft]);

  useEffect(() => {
    if (editingSavedDayId && !activeSavedTemplate) {
      setEditingSavedDayId(null);
    }
  }, [editingSavedDayId, activeSavedTemplate]);

  useEffect(() => {
    if (deck.length === 0) {
      setPreviewIndex(0);
      setSinglePage(1);
    } else {
      setPreviewIndex((prev) => Math.min(prev, deck.length - 1));
      setSinglePage((prev) => Math.min(Math.max(1, prev), deck.length));
    }
  }, [deck.length]);

  const currentPreviewCopy =
    deck[previewIndex] ?? {
      copyNumber: 1,
      recipientName: 'Sample Gun',
      orderedNames: ['Sample Gun'],
    };

  const printResolution = useMemo(
    () => resolvePrintPages(printMode, singlePage, rangeText, deck.length),
    [printMode, singlePage, rangeText, deck.length]
  );

  const copiesToPrint = useMemo(() => {
    if (!printResolution.valid) return deck;
    return printResolution.pages.map((p) => deck[p - 1]).filter(Boolean);
  }, [printResolution, deck]);

  const handleReshuffle = () => {
    setShuffleSeed((prev) => prev + 137 + Math.floor(Math.random() * 500));
  };

  const handleOpenPrintConfirm = () => {
    if (deck.length === 0) return;
    setSeasonPrintReport(null);
    setSinglePage(previewIndex + 1);
    setRangeText(`1-${Math.min(4, deck.length)}`);
    setIsPrintModalOpen(true);
  };

  const handleConfirmPrint = () => {
    setSeasonPrintReport(null);
    setIsPrintModalOpen(false);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const handlePrintSeasonSummary = (report: SeasonSummaryReport) => {
    setSeasonPrintReport(report);
    setIsSeasonModalOpen(false);
    window.setTimeout(() => {
      window.print();
    }, 140);
  };

  const handleSaveNewDay = () => {
    const label = draft.eventTitle.trim() || 'Untitled Shoot Day';
    const next: SavedTemplate = {
      id: `tpl-${Date.now()}`,
      name: label,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      draft,
    };
    setSavedTemplates((prev) => [next, ...prev].slice(0, 60));
    setEditingSavedDayId(next.id);
    setSaveNotice(`Saved "${label}"`);
  };

  const handleUpdateSavedDay = () => {
    if (!editingSavedDayId) {
      handleSaveNewDay();
      return;
    }
    const label = draft.eventTitle.trim() || 'Untitled Shoot Day';
    setSavedTemplates((prev) =>
      prev.map((tpl) =>
        tpl.id === editingSavedDayId
          ? {
              ...tpl,
              name: label,
              updatedAt: new Date().toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              }),
              draft,
            }
          : tpl
      )
    );
    setSaveNotice(`Updated "${label}"`);
  };

  const handleEditSavedDayById = (id: string) => {
    const found = savedTemplates.find((t) => t.id === id);
    if (!found) return;
    setDraft(sanitizeDraft(found.draft));
    setEditingSavedDayId(found.id);
    setPreviewIndex(0);
    setDesktopTab('bag');
    setMobileView('bag');
  };

  const handleDeleteTemplate = (id: string) => {
    setSavedTemplates((prev) => prev.filter((t) => t.id !== id));
    if (editingSavedDayId === id) {
      setEditingSavedDayId(null);
    }
  };

  const handleResetSample = () => {
    setDraft(DEFAULT_CARD_DRAFT);
    setEditingSavedDayId(null);
    setPreviewIndex(0);
    handleReshuffle();
  };

  const jumpToDesktopSection = (tab: StudioTab) => {
    setDesktopTab(tab);
    const viewMap: Record<StudioTab, MobileView> = {
      bag: 'bag',
      names: 'names',
      setup: 'settings',
    };
    setMobileView(viewMap[tab]);
  };

  const renderSetupPanel = () => (
    <div className="space-y-6">
      {/* Watermarks Section */}
      <WatermarkControls draft={draft} onChange={setDraft} />

      <div className="border-t border-zinc-200 pt-5">
        <h3 className="text-sm font-semibold text-zinc-900">Card Stock & Dimensions</h3>
        <p className="mt-0.5 text-xs text-zinc-500">
          Choose the physical sheet you feed into the printer (outside is pre-printed).
        </p>
        <div className="mt-3 space-y-2.5">
          {(Object.keys(PAPER_SPECS) as PaperPresetId[]).map((presetKey) => {
            const option = PAPER_SPECS[presetKey];
            const active = draft.paperPreset === presetKey;
            return (
              <button
                key={presetKey}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, paperPreset: presetKey }))}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-50/60'
                    : 'border-zinc-200 bg-white hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-900">{option.label}</span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'font-semibold text-blue-700' : 'text-zinc-400'
                    }`}
                  >
                    {active ? 'Selected' : 'Select'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-zinc-600">{option.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-zinc-200 pt-5">
        <span className="block text-sm font-semibold text-zinc-900">Typography Style</span>
        <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-zinc-100 p-1">
          {(
            [
              { id: 'editorial', label: 'Editorial Serif', fontClass: 'font-display' },
              { id: 'clean', label: 'Modern Sans', fontClass: 'font-sans' },
            ] as { id: CardFontStyle; label: string; fontClass: string }[]
          ).map((styleOption) => (
            <button
              key={styleOption.id}
              type="button"
              onClick={() => setDraft((prev) => ({ ...prev, fontStyle: styleOption.id }))}
              className={`min-h-[42px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${styleOption.fontClass} ${
                draft.fontStyle === styleOption.id
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {styleOption.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 border-t border-zinc-200 pt-5">
        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
          <div>
            <span className="block text-sm font-medium text-zinc-900">
              Show center fold guide in preview
            </span>
            <span className="block text-xs text-zinc-500">
              Visualizes where the pre-scored crease sits
            </span>
          </div>
          <input
            type="checkbox"
            checked={draft.showFoldGuideOnPreview}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, showFoldGuideOnPreview: e.target.checked }))
            }
            className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
          />
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
          <div>
            <span className="block text-sm font-medium text-zinc-900">
              Show copy number in corner
            </span>
            <span className="block text-xs text-zinc-500">
              Prints subtle 1 / {Math.max(1, deck.length)} indicator at bottom right
            </span>
          </div>
          <input
            type="checkbox"
            checked={draft.showCopyNumber}
            onChange={(e) =>
              setDraft((prev) => ({ ...prev, showCopyNumber: e.target.checked }))
            }
            className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
          />
        </label>
      </div>

      {/* Saved Shoot Days & Season Summary */}
      <div className="border-t border-zinc-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Saved Shoot Days</h3>
            <p className="text-xs text-zinc-500">
              Edit past days if late birds are picked, or view the season summary
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editingSavedDayId ? (
              <button
                type="button"
                onClick={handleUpdateSavedDay}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Update Day
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleSaveNewDay}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Save as New
            </button>
            <button
              type="button"
              onClick={() => setIsSeasonModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Season Summary ({savedTemplates.length})
            </button>
          </div>
        </div>

        {savedTemplates.length > 0 ? (
          <div className="mt-3 max-h-64 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-white">
            {savedTemplates.map((tpl) => {
              const tplBag = computeBagMetrics(
                tpl.draft.quarryItems,
                tpl.draft.shotCount,
                tpl.draft.showShotAverage
              );
              const isEditingThis = tpl.id === editingSavedDayId;
              return (
                <div
                  key={tpl.id}
                  className={`flex min-h-[56px] items-center justify-between gap-2 px-3.5 py-2.5 ${
                    isEditingThis ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleEditSavedDayById(tpl.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-900">
                        {tpl.draft.eventTitle.trim() || tpl.name}
                      </span>
                      {isEditingThis && (
                        <span className="text-xs font-semibold text-blue-700 shrink-0">
                          · Editing
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500">
                      Bag {tplBag.totalBag} · {parseNamesList(tpl.draft.namesRaw).length} names ·{' '}
                      {tpl.draft.eventDate.trim() || tpl.updatedAt}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditSavedDayById(tpl.id)}
                    aria-label={`Edit saved shoot day ${tpl.name}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shrink-0"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteTemplate(tpl.id)}
                    aria-label={`Delete saved shoot day ${tpl.name}`}
                    className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-700 shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-4 text-center text-xs text-zinc-500">
            Tap Save Day after each shoot to build an editable log and end-of-season summary.
          </p>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleResetSample}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset to Sample Card
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div className="no-print min-h-screen bg-zinc-100 pb-20 text-zinc-900 lg:pb-10">
        {/* Top Bar: 3-zone contract */}
        <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
            {/* Zone 1: Brand Title */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                jumpToDesktopSection('bag');
              }}
              className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
            >
              <img
                src="./favicon-pheasant.png"
                alt=""
                referrerPolicy="no-referrer"
                className="h-7 w-7 object-contain"
              />
              <span>GameCard</span>
            </a>

            {/* Zone 2: Concise single-line navigation links */}
            <nav
              aria-label="Workspace sections"
              className="hidden items-center gap-6 text-sm font-medium text-zinc-600 lg:flex"
            >
              <button
                type="button"
                onClick={() => jumpToDesktopSection('bag')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 ${
                  desktopTab === 'bag' ? 'text-zinc-900 underline underline-offset-8' : ''
                }`}
              >
                Bag & Notes
              </button>
              <button
                type="button"
                onClick={() => jumpToDesktopSection('names')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 ${
                  desktopTab === 'names' ? 'text-zinc-900 underline underline-offset-8' : ''
                }`}
              >
                Names
              </button>
              <button
                type="button"
                onClick={() => jumpToDesktopSection('setup')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 ${
                  desktopTab === 'setup' ? 'text-zinc-900 underline underline-offset-8' : ''
                }`}
              >
                Settings
              </button>
              <button
                type="button"
                onClick={() => setIsSeasonModalOpen(true)}
                className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900"
              >
                Season Summary
              </button>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                disabled={deck.length === 0}
                onClick={handleOpenPrintConfirm}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-zinc-300 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4 lg:text-sm"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print Cards
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:pt-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
            <div>
              <h1 className="font-display text-xl font-semibold text-zinc-900 sm:text-2xl">
                GameCard
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                <span>{spec.shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">Total Bag {bagMetrics.totalBag}</span>
                {bagMetrics.shotAverageLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Avg {bagMetrics.shotAverageLabel}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {parsedNames.length} {parsedNames.length === 1 ? 'card' : 'cards'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {saveNotice && (
                <span className="text-xs font-semibold text-emerald-700">{saveNotice}</span>
              )}
              {activeSavedTemplate ? (
                <button
                  type="button"
                  onClick={handleUpdateSavedDay}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Update Saved Day
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveNewDay}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Save Day
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSeasonModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap shrink-0 lg:hidden"
              >
                <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                Season
              </button>
              <PWAInstallButton />
            </div>
          </div>

          {/* Active Saved-Day Edit Banner */}
          {activeSavedTemplate && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950">
              <div>
                <span className="font-semibold">
                  Editing saved shoot day: {activeSavedTemplate.name}
                </span>
                <span className="ml-2 text-blue-800">
                  Update the bag or notes, then save changes to keep your season summary accurate.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUpdateSavedDay}
                  className="min-h-[34px] rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={handleSaveNewDay}
                  className="min-h-[34px] rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100 whitespace-nowrap"
                >
                  Save as New
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSavedDayId(null)}
                  className="min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100 whitespace-nowrap"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* LEFT COLUMN: Editor Controls */}
            <section
              aria-label="Card content editor"
              className={`lg:col-span-5 ${mobileView === 'preview' ? 'hidden lg:block' : 'block'}`}
            >
              <div className="rounded-2xl border border-zinc-200 bg-white shadow-xs">
                {/* Desktop Editor Tabs */}
                <div className="hidden border-b border-zinc-200 p-1.5 lg:grid lg:grid-cols-3 lg:gap-1">
                  <button
                    type="button"
                    onClick={() => setDesktopTab('bag')}
                    className={`min-h-[42px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      desktopTab === 'bag'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}
                  >
                    Bag & Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopTab('names')}
                    className={`min-h-[42px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      desktopTab === 'names'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}
                  >
                    Gun Names ({parsedNames.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesktopTab('setup')}
                    className={`min-h-[42px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      desktopTab === 'setup'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                    }`}
                  >
                    Settings
                  </button>
                </div>

                {/* Mobile Section Header */}
                <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3.5 lg:hidden">
                  <h2 className="text-sm font-semibold text-zinc-900">
                    {mobileView === 'bag'
                      ? 'Bag & Notes'
                      : mobileView === 'names'
                        ? 'Gun Names'
                        : 'Settings'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMobileView('preview')}
                    className="text-xs font-semibold text-blue-700"
                  >
                    View Preview
                  </button>
                </div>

                <div className="p-5">
                  <div className="hidden lg:block">
                    {desktopTab === 'bag' && <QuarryEditor draft={draft} onChange={setDraft} />}
                    {desktopTab === 'names' && (
                      <NamesEditor
                        draft={draft}
                        parsedNames={parsedNames}
                        onChange={setDraft}
                      />
                    )}
                    {desktopTab === 'setup' && renderSetupPanel()}
                  </div>

                  <div className="lg:hidden">
                    {mobileView === 'bag' && <QuarryEditor draft={draft} onChange={setDraft} />}
                    {mobileView === 'names' && (
                      <NamesEditor
                        draft={draft}
                        parsedNames={parsedNames}
                        onChange={setDraft}
                      />
                    )}
                    {mobileView === 'settings' && renderSetupPanel()}
                  </div>
                </div>
              </div>
            </section>

            {/* RIGHT COLUMN: Interactive Inside Spread Preview */}
            <section
              id="preview-stage"
              aria-label="Live inside card preview"
              className={`lg:sticky lg:top-24 lg:col-span-7 ${
                mobileView === 'preview' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-500">
                      Inside Spread Preview
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-sm font-semibold text-zinc-900">
                      <span className="truncate">
                        {deck.length > 0
                          ? `Top Name: ${currentPreviewCopy.recipientName}`
                          : 'Add names to preview copies'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReshuffle}
                      disabled={deck.length < 2}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                      Reshuffle Order
                    </button>
                  </div>
                </div>

                {!dateCheck.isWithinTwoDays && dateCheck.message && (
                  <div
                    role="status"
                    className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-900"
                  >
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      <span>{dateCheck.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, eventDate: formatTodayShootDate() }))
                      }
                      className="min-h-[30px] rounded-lg border border-amber-400 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0"
                    >
                      Set to Today
                    </button>
                  </div>
                )}

                <div className="mt-5 rounded-xl bg-zinc-100/90 p-3 sm:p-6">
                  {deck.length > 0 ? (
                    <ScaledCardPreview
                      draft={draft}
                      spec={spec}
                      copy={currentPreviewCopy}
                      totalCopies={deck.length}
                    />
                  ) : (
                    <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center">
                      <p className="text-sm font-medium text-zinc-800">No attendee names yet</p>
                      <p className="mt-1 max-w-sm text-xs text-zinc-500">
                        Add 8 to 20 names in the Names panel to generate personalized shoot cards.
                      </p>
                    </div>
                  )}
                </div>

                {deck.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewIndex((prev) => Math.max(0, prev - 1))}
                        disabled={previewIndex === 0}
                        aria-label="Previous card copy"
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>

                      <select
                        aria-label="Preview specific recipient copy"
                        value={previewIndex}
                        onChange={(e) => setPreviewIndex(Number(e.target.value))}
                        className="min-h-[44px] max-w-[210px] rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-900 focus:border-blue-700 focus:outline-none sm:max-w-[260px]"
                      >
                        {deck.map((copy, idx) => (
                          <option key={copy.copyNumber} value={idx}>
                            Copy {copy.copyNumber} of {deck.length} · {copy.recipientName}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setPreviewIndex((prev) => Math.min(deck.length - 1, prev + 1))
                        }
                        disabled={previewIndex >= deck.length - 1}
                        aria-label="Next card copy"
                        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenPrintConfirm}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 sm:w-auto whitespace-nowrap"
                    >
                      <Printer className="h-4 w-4" aria-hidden="true" />
                      Review & Print ({deck.length})
                    </button>
                  </div>
                )}

              </div>
            </section>
          </div>
        </main>

        {/* Mobile Bottom Thumb-Zone Navigation Bar */}
        <nav
          aria-label="Mobile workspace navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden"
        >
          <div className="grid h-14 grid-cols-4 items-center">
            <button
              type="button"
              onClick={() => setMobileView('bag')}
              className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                mobileView === 'bag' ? 'text-blue-700' : 'text-zinc-500'
              }`}
            >
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
              <span>Bag & Notes</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('names')}
              className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                mobileView === 'names' ? 'text-blue-700' : 'text-zinc-500'
              }`}
            >
              <Users className="h-5 w-5" aria-hidden="true" />
              <span>Names ({parsedNames.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('preview')}
              className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                mobileView === 'preview' ? 'text-blue-700' : 'text-zinc-500'
              }`}
            >
              <Eye className="h-5 w-5" aria-hidden="true" />
              <span>Preview & Print</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileView('settings')}
              className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                mobileView === 'settings' ? 'text-blue-700' : 'text-zinc-500'
              }`}
            >
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        </nav>

        <OfflineIndicator />
      </div>

      {/* Print Confirmation Dialog */}
      <PrintConfirmModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        onConfirmPrint={handleConfirmPrint}
        deck={deck}
        spec={spec}
        printMode={printMode}
        onChangePrintMode={setPrintMode}
        singlePage={singlePage}
        onChangeSinglePage={setSinglePage}
        rangeText={rangeText}
        onChangeRangeText={setRangeText}
        showFoldGuideInPrint={draft.showFoldGuideInPrint}
        onToggleFoldGuideInPrint={(checked) =>
          setDraft((prev) => ({ ...prev, showFoldGuideInPrint: checked }))
        }
        isDaySaved={isDaySaved}
        isEditingSavedDay={Boolean(activeSavedTemplate)}
        onSaveDay={activeSavedTemplate ? handleUpdateSavedDay : handleSaveNewDay}
      />

      {/* End-of-Season Summary Modal */}
      <SeasonSummaryModal
        isOpen={isSeasonModalOpen}
        onClose={() => setIsSeasonModalOpen(false)}
        savedTemplates={savedTemplates}
        onPrintSummary={handlePrintSeasonSummary}
        onEditSavedDay={handleEditSavedDayById}
      />

      {/* Print Output: Either A4 Season Summary Report or Exact-Millimeter Shoot Cards */}
      {seasonPrintReport ? (
        <SeasonSummaryPrintSheet report={seasonPrintReport} />
      ) : (
        <PrintDeck
          draft={draft}
          spec={spec}
          copiesToPrint={copiesToPrint}
          totalCopies={deck.length}
        />
      )}
    </>
  );
}

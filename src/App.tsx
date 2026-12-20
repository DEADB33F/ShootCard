import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { CloudBackupSection } from './components/CloudBackupSection';
import { DuplicateDateModal } from './components/DuplicateDateModal';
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
  ReleasedBySeasonMap,
  ReleasedQuarryEntry,
  SavedTemplate,
  SeasonSummaryAppearance,
  SeasonSummaryReport,
} from './types/card';
import {
  checkDateWithinTwoDays,
  computeBagMetrics,
  DEFAULT_CARD_DRAFT,
  DEFAULT_SEASON_SUMMARY_APPEARANCE,
  findSavedDaysWithMatchingDate,
  formatTodayShootDate,
  generatePersonalizedDeck,
  getCurrentSeason,
  getTemplateSeason,
  inferSeasonFromDate,
  listAvailableSeasons,
  PAPER_SPECS,
  parseNamesList,
  resolvePrintPages,
  sanitizeSeasonAppearance,
} from './utils/cardLogic';
import {
  buildBackupPayload,
  type GameCardBackupPayload,
  idbDelete,
  idbSet,
  loadWithMigration,
  parseBackupJson,
  sanitizeReleasedBySeason,
  STORAGE_KEYS,
} from './utils/storage';

const ALL_SEASONS = '__all__';

type StudioTab = 'bag' | 'guns' | 'setup';
type MobileView = 'bag' | 'guns' | 'preview' | 'settings';

function normalizePaperPreset(raw: unknown): PaperPresetId {
  if (raw === 'a6' || raw === 'a6_flat') return 'a6';
  if (raw === 'a5' || raw === 'a5_folded_a6') return 'a5';
  return DEFAULT_CARD_DRAFT.paperPreset;
}

function sanitizeDraft(rawDraft: Partial<CardDraft>): CardDraft {
  return {
    ...DEFAULT_CARD_DRAFT,
    ...rawDraft,
    eventTitle:
      typeof rawDraft.eventTitle === 'string'
        ? rawDraft.eventTitle
        : DEFAULT_CARD_DRAFT.eventTitle,
    eventDate:
      typeof rawDraft.eventDate === 'string'
        ? rawDraft.eventDate
        : DEFAULT_CARD_DRAFT.eventDate,
    locationOrHost:
      typeof rawDraft.locationOrHost === 'string'
        ? rawDraft.locationOrHost
        : DEFAULT_CARD_DRAFT.locationOrHost,
    leftNotes:
      typeof rawDraft.leftNotes === 'string'
        ? rawDraft.leftNotes
        : DEFAULT_CARD_DRAFT.leftNotes,
    rightHeader:
      typeof rawDraft.rightHeader === 'string'
        ? rawDraft.rightHeader
        : DEFAULT_CARD_DRAFT.rightHeader,
    namesRaw:
      typeof rawDraft.namesRaw === 'string'
        ? rawDraft.namesRaw
        : DEFAULT_CARD_DRAFT.namesRaw,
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
    leftWatermarkFade:
      typeof rawDraft.leftWatermarkFade === 'number' && Number.isFinite(rawDraft.leftWatermarkFade)
        ? Math.max(0, Math.min(100, rawDraft.leftWatermarkFade))
        : DEFAULT_CARD_DRAFT.leftWatermarkFade,
    leftWatermarkTone:
      rawDraft.leftWatermarkTone === 'bw' || rawDraft.leftWatermarkTone === 'sepia'
        ? rawDraft.leftWatermarkTone
        : DEFAULT_CARD_DRAFT.leftWatermarkTone,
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
    rightWatermarkFade:
      typeof rawDraft.rightWatermarkFade === 'number' && Number.isFinite(rawDraft.rightWatermarkFade)
        ? Math.max(0, Math.min(100, rawDraft.rightWatermarkFade))
        : DEFAULT_CARD_DRAFT.rightWatermarkFade,
    rightWatermarkTone:
      rawDraft.rightWatermarkTone === 'bw' || rawDraft.rightWatermarkTone === 'sepia'
        ? rawDraft.rightWatermarkTone
        : DEFAULT_CARD_DRAFT.rightWatermarkTone,
  };
}

function loadInitialDraft(): CardDraft {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAFT);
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

function sanitizeTemplates(input: unknown): SavedTemplate[] {
  if (!Array.isArray(input)) return [];
  return (input as SavedTemplate[])
    .filter((t) => t && t.draft && Array.isArray(t.draft.quarryItems))
    .map((t) => ({
      ...t,
      season: typeof t.season === 'string' && t.season.trim() ? t.season.trim() : undefined,
      draft: sanitizeDraft(t.draft),
    }));
}

function loadSavedTemplates(): SavedTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
    if (!raw) return [];
    return sanitizeTemplates(JSON.parse(raw));
  } catch {
    return [];
  }
}

function loadInitialEditingId(): string | null {
  try {
    const id = localStorage.getItem(STORAGE_KEYS.EDITING_ID);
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
  const [blankCopyCount, setBlankCopyCount] = useState<number>(1);

  // Season summary, season filtering & print mode switching
  const [isSeasonModalOpen, setIsSeasonModalOpen] = useState<boolean>(false);
  const [seasonPrintReport, setSeasonPrintReport] = useState<SeasonSummaryReport | null>(null);
  const [draftSeasonOverride, setDraftSeasonOverride] = useState<string>('');
  const [editingSeasonDraft, setEditingSeasonDraft] = useState<string>('');
  const [duplicateMatches, setDuplicateMatches] = useState<SavedTemplate[]>([]);
  const [selectedSeasonFilter, setSelectedSeasonFilter] = useState<string>(() => {
    const initialTemplates = loadSavedTemplates();
    const current = getCurrentSeason();
    if (initialTemplates.some((t) => getTemplateSeason(t) === current)) return current;
    const seasons = listAvailableSeasons(initialTemplates);
    return seasons[0] ?? current;
  });

  const [releasedBySeason, setReleasedBySeason] = useState<ReleasedBySeasonMap>({});
  const [seasonAppearance, setSeasonAppearance] = useState<SeasonSummaryAppearance>(
    DEFAULT_SEASON_SUMMARY_APPEARANCE
  );

  const [pendingBackup, setPendingBackup] = useState<GameCardBackupPayload | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const storageReadyRef = useRef<boolean>(false);

  // Hydrate & automatically migrate legacy localStorage data into IndexedDB once on mount
  useEffect(() => {
    let active = true;
    void (async () => {
      const [
        migratedDraft,
        migratedTemplates,
        migratedEditingId,
        migratedReleased,
        migratedSeasonAppearance,
      ] = await Promise.all([
        loadWithMigration<Partial<CardDraft>>(STORAGE_KEYS.DRAFT),
        loadWithMigration<SavedTemplate[]>(STORAGE_KEYS.TEMPLATES),
        loadWithMigration<string>(STORAGE_KEYS.EDITING_ID, (raw) => raw.trim() || undefined),
        loadWithMigration<ReleasedBySeasonMap>(STORAGE_KEYS.RELEASED_BIRDS),
        loadWithMigration<SeasonSummaryAppearance>(STORAGE_KEYS.SEASON_APPEARANCE),
      ]);
      if (!active) return;

      if (migratedDraft && Array.isArray(migratedDraft.quarryItems)) {
        setDraft(sanitizeDraft(migratedDraft));
      }
      if (migratedTemplates !== undefined) {
        const sanitized = sanitizeTemplates(migratedTemplates);
        setSavedTemplates(sanitized);
        const current = getCurrentSeason();
        if (sanitized.some((t) => getTemplateSeason(t) === current)) {
          setSelectedSeasonFilter(current);
        } else {
          const seasons = listAvailableSeasons(sanitized);
          if (seasons[0]) setSelectedSeasonFilter(seasons[0]);
        }
      }
      if (migratedEditingId !== undefined) {
        setEditingSavedDayId(
          typeof migratedEditingId === 'string' && migratedEditingId.trim().length > 0
            ? migratedEditingId
            : null
        );
      }
      if (migratedReleased !== undefined) {
        setReleasedBySeason(sanitizeReleasedBySeason(migratedReleased));
      }
      if (migratedSeasonAppearance !== undefined) {
        setSeasonAppearance(sanitizeSeasonAppearance(migratedSeasonAppearance));
      }

      storageReadyRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist last-used draft to IndexedDB whenever any field changes
  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.DRAFT, draft);
  }, [draft]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.TEMPLATES, savedTemplates);
  }, [savedTemplates]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    if (editingSavedDayId) {
      void idbSet(STORAGE_KEYS.EDITING_ID, editingSavedDayId);
    } else {
      void idbDelete(STORAGE_KEYS.EDITING_ID);
    }
  }, [editingSavedDayId]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.RELEASED_BIRDS, releasedBySeason);
  }, [releasedBySeason]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.SEASON_APPEARANCE, seasonAppearance);
  }, [seasonAppearance]);

  const handleChangeReleasedForSeason = (season: string, entries: ReleasedQuarryEntry[]) => {
    setReleasedBySeason((prev) => ({
      ...prev,
      [season]: entries,
    }));
  };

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

  const availableSeasons = useMemo(
    () => listAvailableSeasons(savedTemplates, [getCurrentSeason()]),
    [savedTemplates]
  );

  const savedOnlySeasons = useMemo(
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

  const effectiveSeasonFilter = useMemo(() => {
    if (savedTemplates.length === 0) return ALL_SEASONS;
    if (selectedSeasonFilter === ALL_SEASONS) return ALL_SEASONS;
    if (seasonCounts.has(selectedSeasonFilter)) return selectedSeasonFilter;
    const current = getCurrentSeason();
    if (seasonCounts.has(current)) return current;
    return savedOnlySeasons[0] ?? ALL_SEASONS;
  }, [savedTemplates.length, selectedSeasonFilter, seasonCounts, savedOnlySeasons]);

  const visibleSavedTemplates = useMemo(() => {
    if (effectiveSeasonFilter === ALL_SEASONS) return savedTemplates;
    return savedTemplates.filter((tpl) => getTemplateSeason(tpl) === effectiveSeasonFilter);
  }, [savedTemplates, effectiveSeasonFilter]);

  const resolvedNewDaySeason = useMemo(
    () => draftSeasonOverride.trim() || inferSeasonFromDate(draft.eventDate),
    [draftSeasonOverride, draft.eventDate]
  );

  const activeSavedTemplate = useMemo(
    () => savedTemplates.find((t) => t.id === editingSavedDayId) ?? null,
    [savedTemplates, editingSavedDayId]
  );

  useEffect(() => {
    if (activeSavedTemplate) {
      setEditingSeasonDraft(getTemplateSeason(activeSavedTemplate));
    } else {
      setEditingSeasonDraft('');
    }
  }, [activeSavedTemplate?.id, activeSavedTemplate?.season]);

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

  const printableDeck = useMemo(
    () =>
      deck.length > 0
        ? deck
        : [
            {
              copyNumber: 1,
              recipientName: 'No gun names listed',
              orderedNames: [],
            },
          ],
    [deck]
  );

  const currentPreviewCopy = printableDeck[previewIndex] ?? printableDeck[0];

  const printResolution = useMemo(
    () => resolvePrintPages(printMode, singlePage, rangeText, printableDeck.length),
    [printMode, singlePage, rangeText, printableDeck.length]
  );

  const copiesToPrint = useMemo(() => {
    if (deck.length === 0) {
      const count = Math.max(1, Math.min(200, Math.floor(blankCopyCount) || 1));
      return Array.from({ length: count }, (_, idx) => ({
        copyNumber: idx + 1,
        recipientName: 'No gun names listed',
        orderedNames: [],
      }));
    }
    if (!printResolution.valid) return printableDeck;
    return printResolution.pages.map((p) => printableDeck[p - 1]).filter(Boolean);
  }, [deck.length, blankCopyCount, printResolution, printableDeck]);

  const handleReshuffle = () => {
    setShuffleSeed((prev) => prev + 137 + Math.floor(Math.random() * 500));
  };

  const handleOpenPrintConfirm = () => {
    setSeasonPrintReport(null);
    setSinglePage(deck.length > 0 ? previewIndex + 1 : 1);
    setRangeText(`1-${Math.min(4, printableDeck.length)}`);
    if (printableDeck.length === 1) {
      setPrintMode('all');
    }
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

  const performSaveNewDay = () => {
    const label = draft.eventTitle.trim() || 'Untitled Shoot Day';
    const season = draftSeasonOverride.trim() || inferSeasonFromDate(draft.eventDate);
    const next: SavedTemplate = {
      id: `tpl-${Date.now()}`,
      name: label,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      season,
      draft,
    };
    setSavedTemplates((prev) => [next, ...prev].slice(0, 5000));
    setEditingSavedDayId(next.id);
    if (effectiveSeasonFilter !== ALL_SEASONS && effectiveSeasonFilter !== season) {
      setSelectedSeasonFilter(season);
    }
    setDraftSeasonOverride('');
    setDuplicateMatches([]);
    setSaveNotice(`Saved "${label}" (${season})`);
  };

  const handleExportBackup = () => {
    setBackupError(null);
    const payload = buildBackupPayload(draft, savedTemplates, releasedBySeason);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `gamecard-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setSaveNotice(`Exported ${savedTemplates.length} saved days`);
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      setPendingBackup(parsed);
    } catch (err) {
      setPendingBackup(null);
      setBackupError(err instanceof Error ? err.message : 'Unable to read backup file.');
    }
  };

  const applyPendingBackup = (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    const incoming = sanitizeTemplates(pendingBackup.savedTemplates);

    if (mode === 'replace') {
      setSavedTemplates(incoming);
      setEditingSavedDayId(null);
      if (pendingBackup.currentDraft) {
        setDraft(sanitizeDraft(pendingBackup.currentDraft));
      }
      if (pendingBackup.releasedBySeason) {
        setReleasedBySeason(sanitizeReleasedBySeason(pendingBackup.releasedBySeason));
      }
      setSaveNotice(`Restored ${incoming.length} saved days`);
    } else {
      setSavedTemplates((prev) => {
        const byId = new Map<string, SavedTemplate>();
        for (const tpl of incoming) {
          byId.set(tpl.id, tpl);
        }
        for (const tpl of prev) {
          if (!byId.has(tpl.id)) {
            byId.set(tpl.id, tpl);
          }
        }
        return Array.from(byId.values());
      });
      if (pendingBackup.releasedBySeason) {
        const incomingReleased = sanitizeReleasedBySeason(pendingBackup.releasedBySeason);
        setReleasedBySeason((prev) => ({ ...incomingReleased, ...prev }));
      }
      setSaveNotice(`Merged ${incoming.length} saved days`);
    }

    const targetSeasons = listAvailableSeasons(incoming);
    if (targetSeasons.length > 0 && selectedSeasonFilter !== ALL_SEASONS) {
      const current = getCurrentSeason();
      setSelectedSeasonFilter(targetSeasons.includes(current) ? current : targetSeasons[0]);
    }
    setPendingBackup(null);
    setBackupError(null);
  };

  const handleSaveNewDay = () => {
    const matches = findSavedDaysWithMatchingDate(savedTemplates, draft.eventDate);
    if (matches.length > 0) {
      setDuplicateMatches(matches);
      return;
    }
    performSaveNewDay();
  };

  const handleOverwriteDuplicateDay = (targetId: string) => {
    const label = draft.eventTitle.trim() || 'Untitled Shoot Day';
    const season = draftSeasonOverride.trim() || inferSeasonFromDate(draft.eventDate);
    setSavedTemplates((prev) =>
      prev.map((tpl) => {
        if (tpl.id !== targetId) return tpl;
        return {
          ...tpl,
          name: label,
          updatedAt: new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          season,
          draft,
        };
      })
    );
    setEditingSavedDayId(targetId);
    setEditingSeasonDraft(season);
    if (effectiveSeasonFilter !== ALL_SEASONS && effectiveSeasonFilter !== season) {
      setSelectedSeasonFilter(season);
    }
    setDraftSeasonOverride('');
    setDuplicateMatches([]);
    setSaveNotice(`Overwrote "${label}" (${season})`);
  };

  const handleUpdateSavedDay = () => {
    if (!editingSavedDayId) {
      handleSaveNewDay();
      return;
    }
    const label = draft.eventTitle.trim() || 'Untitled Shoot Day';
    const nextSeasonInput = editingSeasonDraft.trim();
    const resolvedSeason = nextSeasonInput || inferSeasonFromDate(draft.eventDate);
    setSavedTemplates((prev) =>
      prev.map((tpl) => {
        if (tpl.id !== editingSavedDayId) return tpl;
        return {
          ...tpl,
          name: label,
          updatedAt: new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          season: resolvedSeason,
          draft,
        };
      })
    );
    setEditingSeasonDraft(resolvedSeason);
    if (selectedSeasonFilter !== ALL_SEASONS && selectedSeasonFilter !== resolvedSeason) {
      setSelectedSeasonFilter(resolvedSeason);
    }
    setSaveNotice(`Updated "${label}"`);
  };

  const commitEditingSeason = (rawValue: string) => {
    if (!activeSavedTemplate) return;
    const trimmed = rawValue.trim();
    const resolved =
      trimmed || inferSeasonFromDate(activeSavedTemplate.draft.eventDate || activeSavedTemplate.updatedAt);
    const previous = getTemplateSeason(activeSavedTemplate);
    setEditingSeasonDraft(resolved);
    if (resolved === previous) return;
    setSavedTemplates((prev) =>
      prev.map((tpl) => (tpl.id === activeSavedTemplate.id ? { ...tpl, season: resolved } : tpl))
    );
    if (selectedSeasonFilter !== ALL_SEASONS) {
      setSelectedSeasonFilter(resolved);
    }
    setSaveNotice(`Filed in ${resolved}`);
  };

  const handleEditSavedDayById = (id: string) => {
    const found = savedTemplates.find((t) => t.id === id);
    if (!found) return;
    setDraft(sanitizeDraft(found.draft));
    setEditingSavedDayId(found.id);
    setDraftSeasonOverride('');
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
      guns: 'guns',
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
        <span className="block text-sm font-semibold text-zinc-900">Font Style</span>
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
              onClick={() => setIsSeasonModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              Season Summary ({visibleSavedTemplates.length})
            </button>
          </div>
        </div>

        {/* Save-to-Season Assignment */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
          <label
            htmlFor="save-season-input"
            className="text-xs font-medium text-zinc-700"
          >
            {activeSavedTemplate ? 'Assigned season' : 'Season for new save'}
          </label>
          <input
            id="save-season-input"
            type="text"
            list="gamecard-season-options"
            value={activeSavedTemplate ? editingSeasonDraft : draftSeasonOverride}
            onChange={(e) => {
              if (activeSavedTemplate) {
                setEditingSeasonDraft(e.target.value);
              } else {
                setDraftSeasonOverride(e.target.value);
              }
            }}
            onBlur={(e) => {
              if (activeSavedTemplate) {
                commitEditingSeason(e.target.value);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && activeSavedTemplate) {
                e.currentTarget.blur();
              }
            }}
            placeholder={resolvedNewDaySeason}
            className="min-h-[36px] w-36 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-zinc-900 placeholder:text-zinc-500 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        {savedTemplates.length > 0 ? (
          <>
            {savedOnlySeasons.length > 0 && (
              <div className="mt-3 flex items-center justify-between gap-2">
                <label
                  htmlFor="saved-days-season-filter"
                  className="text-xs font-medium text-zinc-600"
                >
                  Showing season
                </label>
                <select
                  id="saved-days-season-filter"
                  value={effectiveSeasonFilter}
                  onChange={(e) => setSelectedSeasonFilter(e.target.value)}
                  className="min-h-[36px] rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 focus:border-blue-700 focus:outline-none"
                >
                  {savedOnlySeasons.map((season) => {
                    const count = seasonCounts.get(season) ?? 0;
                    return (
                      <option key={season} value={season}>
                        {season} ({count} {count === 1 ? 'day' : 'days'})
                      </option>
                    );
                  })}
                  {savedOnlySeasons.length > 1 && (
                    <option value={ALL_SEASONS}>
                      All Seasons ({savedTemplates.length} days)
                    </option>
                  )}
                </select>
              </div>
            )}

            <div className="mt-2.5 max-h-64 divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-white">
              {visibleSavedTemplates.map((tpl) => {
                const tplBag = computeBagMetrics(
                  tpl.draft.quarryItems,
                  tpl.draft.shotCount,
                  tpl.draft.showShotAverage
                );
                const tplSeason = getTemplateSeason(tpl);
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
                          <span className="shrink-0 text-xs font-semibold text-blue-700">
                            · Editing
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-zinc-500">
                        Bag {tplBag.totalBag} · {parseNamesList(tpl.draft.namesRaw).length} names ·{' '}
                        {tplSeason} · {tpl.draft.eventDate.trim() || tpl.updatedAt}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEditSavedDayById(tpl.id)}
                      aria-label={`Edit saved shoot day ${tpl.name}`}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      aria-label={`Delete saved shoot day ${tpl.name}`}
                      className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-4 text-center text-xs text-zinc-500">
            Saved days will be displayed and be editable here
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

      {/* Advanced: Backup & Restore */}
      <div className="border-t border-zinc-200 pt-5">
        <h3 className="text-sm font-semibold text-zinc-900">Backup & Restore</h3>
        <p className="mt-0.5 text-xs text-zinc-500">
           Backup / Restore / Sync options (custom images are excluded).
        </p>

        <input
          ref={backupInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleBackupFileSelected(e)}
          className="hidden"
        />

        <div className="mt-3">
          <CloudBackupSection
            savedCount={savedTemplates.length}
            buildCurrentBackup={() =>
              buildBackupPayload(draft, savedTemplates, releasedBySeason)
            }
            onBackupLoaded={(payload) => {
              setBackupError(null);
              setPendingBackup(payload);
            }}
            onExportLocalFile={handleExportBackup}
            onImportLocalFile={() => backupInputRef.current?.click()}
            onNotify={(msg) => setSaveNotice(msg)}
          />
        </div>

        {backupError && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {backupError}
          </div>
        )}

        {pendingBackup && (
          <div className="mt-3 space-y-2.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-3 text-xs text-blue-950">
            <div>
              <span className="font-semibold">
                Backup ready: {pendingBackup.savedTemplates.length}{' '}
                {pendingBackup.savedTemplates.length === 1 ? 'shoot day' : 'shoot days'}
              </span>
              <span className="ml-1.5 text-blue-800">
                (from {pendingBackup.exportedAt.slice(0, 10)})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => applyPendingBackup('merge')}
                className="min-h-[34px] rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Merge with Existing
              </button>
              <button
                type="button"
                onClick={() => applyPendingBackup('replace')}
                className="min-h-[34px] rounded-lg border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
              >
                Replace All
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[34px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-800 hover:bg-blue-100"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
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
                onClick={() => jumpToDesktopSection('guns')}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 ${
                  desktopTab === 'guns' ? 'text-zinc-900 underline underline-offset-8' : ''
                }`}
              >
                Gun List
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
                onClick={handleOpenPrintConfirm}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4 lg:text-sm"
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
              <h1
                className={`${
                  draft.fontStyle === 'editorial' ? 'font-display' : 'font-sans'
                } text-xl font-semibold text-zinc-900 sm:text-2xl`}
              >
                {draft.eventTitle.trim() || 'New Shoot Card'}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                {draft.eventDate.trim() && (
                  <>
                    <span>{draft.eventDate.trim()}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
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
                  {parsedNames.length === 0
                    ? 'No gun names'
                    : `${parsedNames.length} ${parsedNames.length === 1 ? 'card' : 'cards'}`}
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
                  Save New Day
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
                  {activeSavedTemplate.draft.eventDate.trim()
                    ? ` · ${activeSavedTemplate.draft.eventDate.trim()}`
                    : ''}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-900">
                  <span>Season</span>
                  <input
                    type="text"
                    list="gamecard-season-options"
                    aria-label="Season for this saved shoot day"
                    value={editingSeasonDraft}
                    onChange={(e) => setEditingSeasonDraft(e.target.value)}
                    onBlur={(e) => commitEditingSeason(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    placeholder={getTemplateSeason(activeSavedTemplate)}
                    className="min-h-[34px] w-28 rounded-lg border border-blue-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-blue-950 placeholder:text-blue-400 focus:border-blue-700 focus:outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleUpdateSavedDay}
                  className="min-h-[34px] rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                >
                  Save Changes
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
                    onClick={() => setDesktopTab('guns')}
                    className={`min-h-[42px] rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      desktopTab === 'guns'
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
                      : mobileView === 'guns'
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
                    {desktopTab === 'guns' && (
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
                    {mobileView === 'guns' && (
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
                          : 'Bag panel only (no gun names listed)'}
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
                  <ScaledCardPreview
                    draft={draft}
                    spec={spec}
                    copy={currentPreviewCopy}
                    totalCopies={printableDeck.length}
                  />
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  {deck.length > 0 ? (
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
                  ) : (
                    <p className="text-xs text-zinc-500">
                      No gun names entered · choose copy count when printing
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenPrintConfirm}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800 sm:w-auto whitespace-nowrap"
                  >
                    <Printer className="h-4 w-4" aria-hidden="true" />
                    {deck.length > 0 ? `Review & Print (${printableDeck.length})` : 'Review & Print'}
                  </button>
                </div>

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
              onClick={() => setMobileView('guns')}
              className={`flex h-full flex-col items-center justify-center gap-0.5 px-1 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                mobileView === 'guns' ? 'text-blue-700' : 'text-zinc-500'
              }`}
            >
              <Users className="h-5 w-5" aria-hidden="true" />
              <span>Guns List ({parsedNames.length})</span>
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
        hasGunNames={deck.length > 0}
        blankCopyCount={blankCopyCount}
        onChangeBlankCopyCount={setBlankCopyCount}
        deck={printableDeck}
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

      <datalist id="gamecard-season-options">
        {availableSeasons.map((season) => (
          <option key={season} value={season} />
        ))}
      </datalist>

      {/* Duplicate Date Confirmation Dialog */}
      <DuplicateDateModal
        isOpen={duplicateMatches.length > 0}
        dateLabel={draft.eventDate.trim()}
        matches={duplicateMatches}
        onCancel={() => setDuplicateMatches([])}
        onOverwrite={handleOverwriteDuplicateDay}
        onAddExtra={performSaveNewDay}
      />

      {/* End-of-Season Summary Modal */}
      <SeasonSummaryModal
        isOpen={isSeasonModalOpen}
        onClose={() => setIsSeasonModalOpen(false)}
        savedTemplates={savedTemplates}
        releasedBySeason={releasedBySeason}
        onChangeReleasedForSeason={handleChangeReleasedForSeason}
        onPrintSummary={handlePrintSeasonSummary}
        onEditSavedDay={handleEditSavedDayById}
        appearance={seasonAppearance}
        onChangeAppearance={setSeasonAppearance}
        initialSeason={effectiveSeasonFilter}
      />

      {/* Print Output: Either A4 Season Summary Report or Exact-Millimeter Shoot Cards */}
      {seasonPrintReport ? (
        <SeasonSummaryPrintSheet report={seasonPrintReport} appearance={seasonAppearance} />
      ) : (
        <PrintDeck
          draft={draft}
          spec={spec}
          copiesToPrint={copiesToPrint}
          totalCopies={deck.length > 0 ? printableDeck.length : copiesToPrint.length}
        />
      )}
    </>
  );
}

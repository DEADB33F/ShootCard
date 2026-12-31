import React, { useEffect, useMemo, useState } from 'react';
import darkModeCircleIcon from './assets/images/gamecard-icon-120-circle.png';
import {
  AlertTriangle,
  BarChart3,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Pencil,
  Plus,
  Printer,
  Settings,
  X,
} from 'lucide-react';
import { DuplicateDateModal } from './components/DuplicateDateModal';
import { useCustomImageLibrary, WATERMARK_PRESETS } from './components/ImagePickerParts';
import { LogDayTab } from './components/LogDayTab';
import { TUTORIAL_STEPS } from './components/tutorialSteps';
import type { WatermarkFocusSignal } from './components/WatermarkControls';
import {
  TutorialCleanupModal,
  TutorialOverlay,
  TutorialWelcomeModal,
} from './components/TutorialWizard';
import { AppUpdateBanner, OfflineIndicator } from './components/PWAStatus';
import {
  RemoteDuplicateWarningModal,
  StartupConflictsModal,
} from './components/SyncConflictModal';
import { useAppUpdater } from './hooks/useAppUpdater';
import { useDriveSync } from './hooks/useDriveSync';
import { usePWAInstall } from './hooks/usePWAInstall';
import { PrintDeck } from './components/PrintDeck';
import { SeasonSummaryPrintSheet } from './components/SeasonSummaryPrintSheet';
import { SeasonSummaryTab } from './components/SeasonSummaryTab';
import { SettingsTab } from './components/SettingsTab';
import { ShootCardsTab } from './components/ShootCardsTab';
import type {
  PrintSelectionMode,
  RegularGunsBySeasonMap,
  ReleasedBySeasonMap,
  ReleasedQuarryEntry,
  SeasonSummaryAppearance,
  SeasonSummaryReport,
  ShootDayDraft,
  ShootDayRecord,
  ThemeMode,
  WorkspaceTab,
} from './types/gamebook';
import {
  buildSeasonSummary,
  collectKnownGunNames,
  createNextDayDraft,
  DEFAULT_SEASON_SUMMARY_APPEARANCE,
  DEFAULT_SHOOT_DAY_DRAFT,
  findMostRecentDay,
  findMostRecentGunsList,
  findSavedDaysWithMatchingDate,
  formatTodayShootDate,
  generatePersonalizedCards,
  getCurrentSeason,
  getRecordSeasonLabel,
  listAvailableSeasons,
  PAPER_SPECS,
  parseGunsList,
  renameSeasonInRecords,
  renameSeasonInRegularGunsMap,
  renameSeasonInReleasedMap,
  resolvePrintPages,
  sanitizeSeasonAppearance,
  sanitizeShootDayDraft,
  sanitizeShootDayRecords,
  sanitizeThemeMode,
  sortShootDaysChronologically,
} from './utils/gamebookLogic';
import {
  buildBackupPayload,
  type GameBookBackupPayload,
  idbDelete,
  idbGet,
  idbSet,
  parseBackupJson,
  sanitizeRegularGunsBySeason,
  sanitizeReleasedBySeason,
  STORAGE_KEYS,
} from './utils/storage';

function loadInitialThemeMode(): ThemeMode {
  try {
    return sanitizeThemeMode(localStorage.getItem(STORAGE_KEYS.THEME_MODE));
  } catch {
    return 'auto';
  }
}

export default function App() {
  const [shootDays, setShootDays] = useState<ShootDayRecord[]>([]);
  const [draft, setDraft] = useState<ShootDayDraft>(DEFAULT_SHOOT_DAY_DRAFT);
  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [activeSeasonLabel, setActiveSeasonLabel] = useState<string>('');
  const [seasonInputText, setSeasonInputText] = useState<string>('');
  const [isEditingSeasonName, setIsEditingSeasonName] = useState<boolean>(false);
  const [seasonNameWarning, setSeasonNameWarning] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('log');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Date.now() % 1000000));
  const [previewIndex, setPreviewIndex] = useState<number>(0);

  // Inline card print selection state
  const [printMode, setPrintMode] = useState<PrintSelectionMode>('all');
  const [singlePage, setSinglePage] = useState<number>(1);
  const [rangeText, setRangeText] = useState<string>('1-4');
  const [blankCopyCount, setBlankCopyCount] = useState<number>(1);

  // Season summary & print state
  const [excludedDayIds, setExcludedDayIds] = useState<Set<string>>(() => new Set());
  const [seasonPrintReport, setSeasonPrintReport] = useState<SeasonSummaryReport | null>(null);
  const [releasedBySeason, setReleasedBySeason] = useState<ReleasedBySeasonMap>({});
  const [regularGunsBySeason, setRegularGunsBySeason] = useState<RegularGunsBySeasonMap>({});
  const [summaryAppearance, setSummaryAppearance] = useState<SeasonSummaryAppearance>(
    DEFAULT_SEASON_SUMMARY_APPEARANCE
  );

  // Theme & backup state
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadInitialThemeMode);
  const [duplicateMatches, setDuplicateMatches] = useState<ShootDayRecord[]>([]);
  const [pendingBackup, setPendingBackup] = useState<GameBookBackupPayload | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const [seasonDropdownOpen, setSeasonDropdownOpen] = useState(false);
  const seasonPickerRef = React.useRef<HTMLDivElement | null>(null);
  const seasonInputRef = React.useRef<HTMLInputElement | null>(null);

  // Tutorial wizard state
  const [tutorialPhase, setTutorialPhase] = useState<'idle' | 'welcome' | 'running' | 'cleanup'>(
    'idle'
  );
  const [tutorialStepIndex, setTutorialStepIndex] = useState<number>(0);
  const [tutorialSampleDayId, setTutorialSampleDayId] = useState<string | null>(null);
  const [tutorialHasSeededSample, setTutorialHasSeededSample] = useState<boolean>(false);
  const [tutorialEndedBySkip, setTutorialEndedBySkip] = useState<boolean>(false);
  const [tutorialNotice, setTutorialNotice] = useState<string | null>(null);
  const tutorialSnapshotRef = React.useRef<{
    hadExistingData: boolean;
    draft: ShootDayDraft;
    activeSeasonLabel: string;
    editingDayId: string | null;
  } | null>(null);

  const [storageReady, setStorageReady] = useState<boolean>(false);
  const storageReadyRef = React.useRef<boolean>(false);
  const isPrintingRef = React.useRef<boolean>(false);
  const quickPhotoInputRef = React.useRef<HTMLInputElement | null>(null);
  const quickPhotoTargetSideRef = React.useRef<'left' | 'right'>('right');
  const [watermarkFocusSignal, setWatermarkFocusSignal] = useState<WatermarkFocusSignal | null>(
    null
  );
  const { addImageFromFile } = useCustomImageLibrary();
  const appUpdater = useAppUpdater();
  const pwaInstall = usePWAInstall();

  const driveSync = useDriveSync({
    storageReady,
    shootDays,
    draft,
    activeSeasonLabel,
    releasedBySeason,
    regularGunsBySeason,
    onApplyShootDays: setShootDays,
    onApplyReleased: setReleasedBySeason,
    onApplyRegularGuns: setRegularGunsBySeason,
    onLoadBackupIntoPending: (payload) => {
      setBackupError(null);
      setPendingBackup(payload);
    },
    onNotify: (msg) => setSaveNotice(msg),
  });

  // Close the season list dropdown on outside click
  useEffect(() => {
    if (!seasonDropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (seasonPickerRef.current && !seasonPickerRef.current.contains(e.target as Node)) {
        setSeasonDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [seasonDropdownOpen]);

  // Apply light/auto/dark theme to documentElement and subscribe to system changes in 'auto' mode.
  // Skip toggling while Print Preview is active so Chromium/WebKit print light-mode emulation
  // doesn't flip the visible studio UI behind the dialog back to light mode.
  useEffect(() => {
    const root = document.documentElement;
    const colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)');
    const printMedia = window.matchMedia('print');
    const apply = (ignorePrintGuard = false) => {
      if (!ignorePrintGuard && (isPrintingRef.current || printMedia.matches)) {
        return;
      }
      const shouldBeDark = themeMode === 'dark' || (themeMode === 'auto' && colorSchemeMedia.matches);
      root.classList.toggle('dark', shouldBeDark);
    };
    apply(true);
    try {
      localStorage.setItem(STORAGE_KEYS.THEME_MODE, themeMode);
    } catch {
      // Ignore storage write errors
    }
    const handleBeforePrint = () => {
      isPrintingRef.current = true;
    };
    const handleAfterPrint = () => {
      isPrintingRef.current = false;
      apply(true);
    };
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    if (themeMode !== 'auto') {
      return () => {
        window.removeEventListener('beforeprint', handleBeforePrint);
        window.removeEventListener('afterprint', handleAfterPrint);
      };
    }
    const handleColorSchemeChange = () => apply(false);
    colorSchemeMedia.addEventListener('change', handleColorSchemeChange);
    return () => {
      colorSchemeMedia.removeEventListener('change', handleColorSchemeChange);
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, [themeMode]);

  // Keep the visible season text input synced when activeSeasonLabel changes externally
  useEffect(() => {
    setSeasonInputText(activeSeasonLabel);
  }, [activeSeasonLabel]);

  // Hydrate workspace state from GameBook IndexedDB
  useEffect(() => {
    let active = true;
    void (async () => {
      const [
        storedDraft,
        storedDays,
        storedEditingId,
        storedActiveSeason,
        storedReleased,
        storedRegularGuns,
        storedSummaryAppearance,
        storedThemeMode,
      ] = await Promise.all([
        idbGet<unknown>(STORAGE_KEYS.DRAFT),
        idbGet<unknown>(STORAGE_KEYS.SHOOT_DAYS),
        idbGet<string>(STORAGE_KEYS.EDITING_ID),
        idbGet<string>(STORAGE_KEYS.ACTIVE_SEASON),
        idbGet<unknown>(STORAGE_KEYS.RELEASED_BIRDS),
        idbGet<unknown>(STORAGE_KEYS.REGULAR_GUNS),
        idbGet<unknown>(STORAGE_KEYS.SEASON_APPEARANCE),
        idbGet<string>(STORAGE_KEYS.THEME_MODE),
      ]);
      if (!active) return;

      let loadedDays: ShootDayRecord[] = [];
      if (storedDays !== undefined) {
        loadedDays = sanitizeShootDayRecords(storedDays);
        setShootDays(loadedDays);
      }
      if (storedDraft !== undefined) {
        setDraft(sanitizeShootDayDraft(storedDraft));
      }
      if (storedEditingId !== undefined) {
        setEditingDayId(
          typeof storedEditingId === 'string' && storedEditingId.trim().length > 0
            ? storedEditingId
            : null
        );
      }
      if (storedActiveSeason && storedActiveSeason.trim()) {
        setActiveSeasonLabel(storedActiveSeason.trim());
      } else if (loadedDays.length > 0) {
        const seasons = listAvailableSeasons(loadedDays);
        if (seasons[0]) setActiveSeasonLabel(seasons[0]);
      }
      if (storedReleased !== undefined) {
        setReleasedBySeason(sanitizeReleasedBySeason(storedReleased));
      }
      if (storedRegularGuns !== undefined) {
        setRegularGunsBySeason(sanitizeRegularGunsBySeason(storedRegularGuns));
      }
      if (storedSummaryAppearance !== undefined) {
        setSummaryAppearance(sanitizeSeasonAppearance(storedSummaryAppearance));
      }
      if (storedThemeMode !== undefined) {
        setThemeMode(sanitizeThemeMode(storedThemeMode));
      }

      storageReadyRef.current = true;
      setStorageReady(true);

      // Prompt brand-new users once after hydration completes
      let storedTutorialStatus: string | null = null;
      try {
        storedTutorialStatus = localStorage.getItem(STORAGE_KEYS.TUTORIAL_STATUS);
      } catch {
        // Ignore storage read errors
      }
      if (!storedTutorialStatus && loadedDays.length === 0) {
        setTutorialPhase('welcome');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Persist workspace state to IndexedDB
  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.DRAFT, draft);
  }, [draft]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.SHOOT_DAYS, shootDays);
  }, [shootDays]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    if (editingDayId) {
      void idbSet(STORAGE_KEYS.EDITING_ID, editingDayId);
    } else {
      void idbDelete(STORAGE_KEYS.EDITING_ID);
    }
  }, [editingDayId]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    const hasSavedDayInSeason = shootDays.some(
      (day) => getRecordSeasonLabel(day) === activeSeasonLabel
    );
    if (!hasSavedDayInSeason) return;
    void idbSet(STORAGE_KEYS.ACTIVE_SEASON, activeSeasonLabel);
  }, [activeSeasonLabel, shootDays]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.RELEASED_BIRDS, releasedBySeason);
  }, [releasedBySeason]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.REGULAR_GUNS, regularGunsBySeason);
  }, [regularGunsBySeason]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.SEASON_APPEARANCE, summaryAppearance);
  }, [summaryAppearance]);

  useEffect(() => {
    if (!storageReadyRef.current) return;
    void idbSet(STORAGE_KEYS.THEME_MODE, themeMode);
  }, [themeMode]);

  useEffect(() => {
    const handleAfterPrint = () => setSeasonPrintReport(null);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  useEffect(() => {
    if (!saveNotice) return;
    const timer = window.setTimeout(() => setSaveNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [saveNotice]);

  useEffect(() => {
    if (!tutorialNotice) return;
    const timer = window.setTimeout(() => setTutorialNotice(null), 7000);
    return () => window.clearTimeout(timer);
  }, [tutorialNotice]);

  const seasonPlaceholder = useMemo(() => `Estate Name - ${getCurrentSeason()}`, []);

  // Derived collections
  const savedSeasons = useMemo(() => listAvailableSeasons(shootDays), [shootDays]);
  const isCurrentSeasonUnsaved = useMemo(
    () =>
      !activeSeasonLabel.trim() ||
      !shootDays.some((day) => getRecordSeasonLabel(day) === activeSeasonLabel),
    [shootDays, activeSeasonLabel]
  );
  const availableSeasons = useMemo(() => {
    if (isCurrentSeasonUnsaved) {
      return [activeSeasonLabel, ...savedSeasons];
    }
    return savedSeasons;
  }, [savedSeasons, activeSeasonLabel, isCurrentSeasonUnsaved]);

  const seasonDays = useMemo(() => {
    if (!activeSeasonLabel.trim()) return [];
    const matching = shootDays.filter(
      (day) => getRecordSeasonLabel(day) === activeSeasonLabel
    );
    return sortShootDaysChronologically(matching);
  }, [shootDays, activeSeasonLabel]);

  const activeSeasonIndex = availableSeasons.indexOf(activeSeasonLabel);
  const isViewingMostRecentSeason = activeSeasonIndex <= 0;

  const knownGunNames = useMemo(() => collectKnownGunNames(shootDays), [shootDays]);
  const previousDayGuns = useMemo(
    () => findMostRecentGunsList(shootDays, activeSeasonLabel),
    [shootDays, activeSeasonLabel]
  );
  const parsedGuns = useMemo(() => parseGunsList(draft.gunsListRaw), [draft.gunsListRaw]);
  const spec = PAPER_SPECS[draft.paperPreset];

  const cards = useMemo(
    () => generatePersonalizedCards(parsedGuns, shuffleSeed),
    [parsedGuns, shuffleSeed]
  );

  const printableCards = useMemo(
    () =>
      cards.length > 0
        ? cards
        : [
            {
              copyNumber: 1,
              recipientName: 'No gun names listed',
              orderedNames: [],
            },
          ],
    [cards]
  );

  const previewCard = printableCards[previewIndex] ?? printableCards[0];

  const printResolution = useMemo(
    () => resolvePrintPages(printMode, singlePage, rangeText, printableCards.length),
    [printMode, singlePage, rangeText, printableCards.length]
  );

  const cardsToPrint = useMemo(() => {
    if (cards.length === 0) {
      const count = Math.max(1, Math.min(200, Math.floor(blankCopyCount) || 1));
      return Array.from({ length: count }, (_, idx) => ({
        copyNumber: idx + 1,
        recipientName: 'No gun names listed',
        orderedNames: [],
      }));
    }
    if (!printResolution.valid) return printableCards;
    return printResolution.pages.map((p) => printableCards[p - 1]).filter(Boolean);
  }, [cards.length, blankCopyCount, printResolution, printableCards]);

  useEffect(() => {
    if (cards.length === 0) {
      setPreviewIndex(0);
      setSinglePage(1);
    } else {
      setPreviewIndex((prev) => Math.min(prev, cards.length - 1));
      setSinglePage((prev) => Math.min(Math.max(1, prev), cards.length));
    }
  }, [cards.length]);

  const activeRecord = useMemo(
    () => shootDays.find((day) => day.id === editingDayId) ?? null,
    [shootDays, editingDayId]
  );

  useEffect(() => {
    if (editingDayId && !activeRecord) {
      setEditingDayId(null);
    }
  }, [editingDayId, activeRecord]);

  const isDaySaved = useMemo(() => {
    if (!activeRecord) return false;
    return (
      activeRecord.seasonLabel === activeSeasonLabel &&
      JSON.stringify(activeRecord.draft) === JSON.stringify(draft)
    );
  }, [activeRecord, activeSeasonLabel, draft]);

  const currentSeasonReleasedEntries: ReleasedQuarryEntry[] = useMemo(
    () => releasedBySeason[activeSeasonLabel] ?? [],
    [releasedBySeason, activeSeasonLabel]
  );

  const currentSeasonRegularGuns: string[] = useMemo(
    () => regularGunsBySeason[activeSeasonLabel] ?? [],
    [regularGunsBySeason, activeSeasonLabel]
  );

  // Focus the season name input whenever edit mode is activated
  const focusSeasonInput = (selectAll = false) => {
    window.requestAnimationFrame(() => {
      const el = seasonInputRef.current;
      if (!el) return;
      el.focus();
      if (selectAll) el.select();
    });
  };

  const handleBeginSeasonEdit = () => {
    setSeasonDropdownOpen(false);
    setSeasonInputText(activeSeasonLabel);
    setSeasonNameWarning(null);
    setIsEditingSeasonName(true);
    focusSeasonInput(true);
  };

  const handleCancelSeasonEdit = () => {
    setSeasonInputText(activeSeasonLabel);
    setIsEditingSeasonName(false);
    if (activeSeasonLabel.trim()) {
      setSeasonNameWarning(null);
    }
  };

  // Season descriptor commit with cascade rename across linked days, released birds & regular guns
  const commitSeasonLabelEdit = (rawValue: string): string | null => {
    const nextLabel = rawValue.trim();
    const prevLabel = activeSeasonLabel.trim();
    if (!nextLabel) {
      // Never wipe out a saved season name; leave brand-new unsaved season blank
      if (prevLabel) {
        setSeasonInputText(prevLabel);
        setIsEditingSeasonName(false);
        return prevLabel;
      }
      setSeasonInputText('');
      setActiveSeasonLabel('');
      return null;
    }

    setSeasonNameWarning(null);
    setIsEditingSeasonName(false);

    if (nextLabel === prevLabel) {
      setSeasonInputText(nextLabel);
      return nextLabel;
    }

    const matchingCount = prevLabel
      ? shootDays.filter((day) => getRecordSeasonLabel(day) === prevLabel).length
      : 0;

    if (
      prevLabel &&
      (matchingCount > 0 ||
        prevLabel in releasedBySeason ||
        prevLabel in regularGunsBySeason)
    ) {
      setShootDays((prev) => renameSeasonInRecords(prev, prevLabel, nextLabel));
      setReleasedBySeason((prev) => renameSeasonInReleasedMap(prev, prevLabel, nextLabel));
      setRegularGunsBySeason((prev) =>
        renameSeasonInRegularGunsMap(prev, prevLabel, nextLabel)
      );
      setSummaryAppearance((prev) =>
        prev.headerTitle === prevLabel ? { ...prev, headerTitle: nextLabel } : prev
      );
      setActiveSeasonLabel(nextLabel);
      setSeasonInputText(nextLabel);
      setSaveNotice(
        matchingCount > 0
          ? `Renamed season across ${matchingCount} ${matchingCount === 1 ? 'day' : 'days'}`
          : `Renamed season to "${nextLabel}"`
      );
      return nextLabel;
    }

    setSummaryAppearance((prev) =>
      prev.headerTitle === prevLabel ? { ...prev, headerTitle: nextLabel } : prev
    );
    setActiveSeasonLabel(nextLabel);
    setSeasonInputText(nextLabel);
    return nextLabel;
  };

  const resolveSeasonNameForSave = (): string | null => {
    const candidate = (isEditingSeasonName ? seasonInputText : activeSeasonLabel).trim();
    if (!candidate) {
      setSeasonNameWarning('Please enter a shoot / season name before saving this day.');
      setIsEditingSeasonName(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      focusSeasonInput(false);
      return null;
    }
    if (isEditingSeasonName || candidate !== activeSeasonLabel) {
      return commitSeasonLabelEdit(candidate);
    }
    setSeasonNameWarning(null);
    return candidate;
  };

  const handleSelectSeason = (target: string) => {
    setSeasonDropdownOpen(false);
    setIsEditingSeasonName(false);
    setSeasonNameWarning(null);
    if (!target) {
      setActiveSeasonLabel('');
      setSeasonInputText('');
      return;
    }
    if (target === activeSeasonLabel) {
      setSeasonInputText(activeSeasonLabel);
      return;
    }
    setActiveSeasonLabel(target);
    setSeasonInputText(target);
    setSummaryAppearance((prev) => (prev.headerTitle ? { ...prev, headerTitle: '' } : prev));
    const daysInTarget = sortShootDaysChronologically(
      shootDays.filter((day) => getRecordSeasonLabel(day) === target)
    );
    if (daysInTarget.length > 0 && editingDayId) {
      setDraft(sanitizeShootDayDraft(daysInTarget[daysInTarget.length - 1].draft));
      setEditingDayId(daysInTarget[daysInTarget.length - 1].id);
      setPreviewIndex(0);
    }
  };

  const handleCycleSeason = (direction: 'prev' | 'next') => {
    if (availableSeasons.length <= 1) return;
    // availableSeasons is sorted newest-first:
    // Left arrow (<) moves to older seasons (higher index); right arrow (>) moves to newer (lower index).
    const nextIdx =
      direction === 'prev'
        ? Math.min(availableSeasons.length - 1, activeSeasonIndex + 1)
        : Math.max(0, activeSeasonIndex - 1);
    const target = availableSeasons[nextIdx];
    if (target === undefined) return;
    handleSelectSeason(target);
  };

  const handleStartNewSeason = () => {
    const templateDay = findMostRecentDay(shootDays, activeSeasonLabel);
    setSeasonDropdownOpen(false);
    setActiveSeasonLabel('');
    setSeasonInputText('');
    setSeasonNameWarning(null);
    setIsEditingSeasonName(true);
    setSummaryAppearance((prev) => (prev.headerTitle ? { ...prev, headerTitle: '' } : prev));
    setDraft(createNextDayDraft(templateDay));
    setEditingDayId(null);
    setPreviewIndex(0);
    setActiveTab('log');
    setSaveNotice('Enter a shoot / season name to begin');
    focusSeasonInput(false);
  };

  // Day CRUD handlers
  const handleSelectSavedDay = (id: string) => {
    const found = shootDays.find((day) => day.id === id);
    if (!found) return;
    const nextSeason = getRecordSeasonLabel(found);
    setDraft(sanitizeShootDayDraft(found.draft));
    setEditingDayId(found.id);
    if (nextSeason !== activeSeasonLabel) {
      setSummaryAppearance((prev) => (prev.headerTitle ? { ...prev, headerTitle: '' } : prev));
    }
    setActiveSeasonLabel(nextSeason);
    setPreviewIndex(0);
  };

  const handleEditDayFromSummary = (id: string) => {
    handleSelectSavedDay(id);
    setActiveTab('log');
  };

  const handleNewBlankDay = () => {
    const templateDay = findMostRecentDay(shootDays, activeSeasonLabel);
    setDraft(createNextDayDraft(templateDay));
    setEditingDayId(null);
    setPreviewIndex(0);
    setSaveNotice('Create New');
  };

  const performSaveNewDay = (
    seasonOverride?: string,
    syncOptions?: { skipRemoteSync?: boolean; targetRemoteId?: string | null; overwriteMatching?: boolean }
  ) => {
    const season = (seasonOverride ?? activeSeasonLabel).trim();
    if (!season) return;
    const record: ShootDayRecord = {
      id: `day-${Date.now()}`,
      seasonLabel: season,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      draft,
    };
    setShootDays((prev) => [record, ...prev].slice(0, 5000));
    setEditingDayId(record.id);
    setActiveSeasonLabel(season);
    setSeasonInputText(season);
    setSeasonNameWarning(null);
    setIsEditingSeasonName(false);
    if (tutorialPhase === 'running' && !tutorialSampleDayId) {
      setTutorialSampleDayId(record.id);
    }
    setDuplicateMatches([]);
    setSaveNotice(`Saved to "${season}"`);

    if (!syncOptions?.skipRemoteSync) {
      void driveSync.syncSavedDayToDrive(record, {
        overwriteMatching: Boolean(syncOptions?.overwriteMatching),
        targetRemoteId: syncOptions?.targetRemoteId ?? null,
      });
    }

    // Auto-advance straight to Card Preview when user clicks Save Day on tutorial Step 5
    if (
      tutorialPhase === 'running' &&
      TUTORIAL_STEPS[tutorialStepIndex]?.id === 'save-day'
    ) {
      const cardPreviewIdx = TUTORIAL_STEPS.findIndex((s) => s.id === 'card-preview');
      if (cardPreviewIdx >= 0) {
        setActiveTab(TUTORIAL_STEPS[cardPreviewIdx].tab);
        setTutorialStepIndex(cardPreviewIdx);
      }
    }
  };

  const handleSaveNewDay = () => {
    const season = resolveSeasonNameForSave();
    if (!season) return;
    if (tutorialPhase === 'running' && !tutorialSampleDayId) {
      performSaveNewDay(season, { skipRemoteSync: true });
      return;
    }
    const matches = findSavedDaysWithMatchingDate(shootDays, draft.shootDate, editingDayId);
    if (matches.length > 0) {
      setDuplicateMatches(matches);
      return;
    }
    const candidateRecord: ShootDayRecord = {
      id: `day-${Date.now()}`,
      seasonLabel: season,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      draft,
    };
    if (driveSync.uiState.autoSyncEnabled && driveSync.uiState.driveToken) {
      void (async () => {
        const result = await driveSync.checkNewDayAgainstRemote(candidateRecord, season);
        if (result === 'proceed') {
          performSaveNewDay(season);
        }
      })();
      return;
    }
    performSaveNewDay(season);
  };

  const handleOverwriteDuplicateDay = (targetId: string) => {
    const season = resolveSeasonNameForSave();
    if (!season) return;
    const updatedRecord: ShootDayRecord = {
      id: targetId,
      seasonLabel: season,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      draft,
    };
    setShootDays((prev) =>
      prev.map((day) => (day.id === targetId ? updatedRecord : day))
    );
    setEditingDayId(targetId);
    setDuplicateMatches([]);
    setSaveNotice(`Updated existing entry (${season})`);
    void driveSync.syncSavedDayToDrive(updatedRecord, { overwriteMatching: true });
  };

  const handleUpdateSavedDay = () => {
    if (!editingDayId) {
      handleSaveNewDay();
      return;
    }
    const season = resolveSeasonNameForSave();
    if (!season) return;
    const updatedRecord: ShootDayRecord = {
      id: editingDayId,
      seasonLabel: season,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      draft,
    };
    setShootDays((prev) =>
      prev.map((day) => (day.id === editingDayId ? updatedRecord : day))
    );
    setSaveNotice('Changes saved');
    void driveSync.syncSavedDayToDrive(updatedRecord, { overwriteMatching: true });

    if (
      tutorialPhase === 'running' &&
      TUTORIAL_STEPS[tutorialStepIndex]?.id === 'save-day'
    ) {
      const cardPreviewIdx = TUTORIAL_STEPS.findIndex((s) => s.id === 'card-preview');
      if (cardPreviewIdx >= 0) {
        setActiveTab(TUTORIAL_STEPS[cardPreviewIdx].tab);
        setTutorialStepIndex(cardPreviewIdx);
      }
    }
  };

  const handleDeleteSavedDay = (id: string) => {
    setShootDays((prev) => prev.filter((day) => day.id !== id));
    setExcludedDayIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (editingDayId === id) {
      setEditingDayId(null);
    }
    setSaveNotice('Shoot day deleted');
  };

  // Summary inclusion handlers
  const handleToggleDayIncluded = (id: string) => {
    setExcludedDayIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSetAllIncluded = (includeAll: boolean) => {
    setExcludedDayIds((prev) => {
      const next = new Set(prev);
      for (const day of seasonDays) {
        if (includeAll) next.delete(day.id);
        else next.add(day.id);
      }
      return next;
    });
  };

  const handleChangeReleasedEntries = (entries: ReleasedQuarryEntry[]) => {
    setReleasedBySeason((prev) => ({
      ...prev,
      [activeSeasonLabel]: entries,
    }));
  };

  const handleChangeRegularGuns = (names: string[]) => {
    setRegularGunsBySeason((prev) => {
      if (names.length === 0) {
        if (!(activeSeasonLabel in prev)) return prev;
        const next = { ...prev };
        delete next[activeSeasonLabel];
        return next;
      }
      return {
        ...prev,
        [activeSeasonLabel]: names,
      };
    });
  };

  // Printing handlers
  const handleReshuffle = () => {
    setShuffleSeed((prev) => prev + 137 + Math.floor(Math.random() * 500));
  };

  // Empty-guns quick photo upload: jump to Shoot Cards, configure the guns pane slot
  // (100% opacity, 5% edge fade, separate images), focus that slot, and open file picker.
  const handleUploadGunPanePhoto = () => {
    const targetSide: 'left' | 'right' = draft.swapPanes ? 'left' : 'right';
    quickPhotoTargetSideRef.current = targetSide;
    setDraft((prev) => ({
      ...prev,
      useSameWatermarkOnBoth: false,
      ...(targetSide === 'left'
        ? { leftWatermarkOpacity: 1, leftWatermarkFade: 5 }
        : { rightWatermarkOpacity: 1, rightWatermarkFade: 5 }),
    }));
    setActiveTab('cards');
    setWatermarkFocusSignal({ side: targetSide, nonce: Date.now() });
    quickPhotoInputRef.current?.click();
  };

  const handleQuickPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await addImageFromFile(file);
    if (!dataUrl) {
      setSaveNotice('Could not load selected image — try another photo.');
      return;
    }
    const targetSide = quickPhotoTargetSideRef.current;
    setDraft((prev) => ({
      ...prev,
      useSameWatermarkOnBoth: false,
      ...(targetSide === 'left'
        ? { leftWatermarkDataUrl: dataUrl, leftWatermarkOpacity: 1, leftWatermarkFade: 5 }
        : { rightWatermarkDataUrl: dataUrl, rightWatermarkOpacity: 1, rightWatermarkFade: 5 }),
    }));
    setSaveNotice('Photo added to card');
  };

  const handlePrintCards = () => {
    isPrintingRef.current = true;
    setSeasonPrintReport(null);
    window.setTimeout(() => window.print(), 120);
  };

  const handlePrintSummary = (report: SeasonSummaryReport) => {
    isPrintingRef.current = true;
    setSeasonPrintReport(report);
    window.setTimeout(() => window.print(), 140);
  };

  const handlePrintCurrentSummaryFromHeader = () => {
    const included = seasonDays.filter((day) => !excludedDayIds.has(day.id));
    if (included.length === 0) return;
    handlePrintSummary(
      buildSeasonSummary(included, activeSeasonLabel, currentSeasonReleasedEntries)
    );
  };

  // Backup handlers
  const handleExportBackup = () => {
    setBackupError(null);
    const payload = buildBackupPayload(
      draft,
      shootDays,
      releasedBySeason,
      activeSeasonLabel,
      regularGunsBySeason
    );
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `gamebook-backup-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setSaveNotice(`Exported ${shootDays.length} shoot days`);
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBackupError(null);
    try {
      const text = await file.text();
      setPendingBackup(parseBackupJson(text));
    } catch (err) {
      setPendingBackup(null);
      setBackupError(err instanceof Error ? err.message : 'Unable to read backup file.');
    }
  };

  const applyPendingBackup = (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    const incoming = sanitizeShootDayRecords(pendingBackup.shootDays);

    if (mode === 'replace') {
      setShootDays(incoming);
      setEditingDayId(null);
      if (pendingBackup.currentDraft) {
        setDraft(sanitizeShootDayDraft(pendingBackup.currentDraft));
      }
      if (pendingBackup.releasedBySeason) {
        setReleasedBySeason(sanitizeReleasedBySeason(pendingBackup.releasedBySeason));
      }
      if (pendingBackup.regularGunsBySeason) {
        setRegularGunsBySeason(sanitizeRegularGunsBySeason(pendingBackup.regularGunsBySeason));
      }
      setSaveNotice(`Restored ${incoming.length} shoot days`);
    } else {
      setShootDays((prev) => {
        const byId = new Map<string, ShootDayRecord>();
        for (const day of incoming) byId.set(day.id, day);
        for (const day of prev) {
          if (!byId.has(day.id)) byId.set(day.id, day);
        }
        return Array.from(byId.values());
      });
      if (pendingBackup.releasedBySeason) {
        const incomingReleased = sanitizeReleasedBySeason(pendingBackup.releasedBySeason);
        setReleasedBySeason((prev) => ({ ...incomingReleased, ...prev }));
      }
      if (pendingBackup.regularGunsBySeason) {
        const incomingRegulars = sanitizeRegularGunsBySeason(pendingBackup.regularGunsBySeason);
        setRegularGunsBySeason((prev) => ({ ...incomingRegulars, ...prev }));
      }
      setSaveNotice(`Merged ${incoming.length} shoot days`);
    }

    if (pendingBackup.activeSeasonLabel) {
      setActiveSeasonLabel(pendingBackup.activeSeasonLabel);
    } else {
      const targetSeasons = listAvailableSeasons(incoming);
      if (targetSeasons[0]) setActiveSeasonLabel(targetSeasons[0]);
    }
    setPendingBackup(null);
    setBackupError(null);
  };

  const handleResetSampleDay = () => {
    const hasExistingWatermark = Boolean(
      draft.leftWatermarkDataUrl || draft.rightWatermarkDataUrl
    );
    const nextDraft: ShootDayDraft = { ...DEFAULT_SHOOT_DAY_DRAFT };

    if (hasExistingWatermark) {
      nextDraft.leftWatermarkDataUrl = draft.leftWatermarkDataUrl;
      nextDraft.leftWatermarkOpacity = draft.leftWatermarkOpacity;
      nextDraft.leftWatermarkFade = draft.leftWatermarkFade;
      nextDraft.leftWatermarkTone = draft.leftWatermarkTone;
      nextDraft.useSameWatermarkOnBoth = draft.useSameWatermarkOnBoth;
      nextDraft.rightWatermarkDataUrl = draft.rightWatermarkDataUrl;
      nextDraft.rightWatermarkOpacity = draft.rightWatermarkOpacity;
      nextDraft.rightWatermarkFade = draft.rightWatermarkFade;
      nextDraft.rightWatermarkTone = draft.rightWatermarkTone;
    } else if (WATERMARK_PRESETS.length > 0) {
      const firstIdx = Math.floor(Math.random() * WATERMARK_PRESETS.length);
      const secondIdx =
        WATERMARK_PRESETS.length > 1
          ? (firstIdx + 1 + Math.floor(Math.random() * (WATERMARK_PRESETS.length - 1))) %
            WATERMARK_PRESETS.length
          : firstIdx;
      nextDraft.leftWatermarkDataUrl = WATERMARK_PRESETS[firstIdx].src;
      nextDraft.rightWatermarkDataUrl = WATERMARK_PRESETS[secondIdx].src;
      nextDraft.useSameWatermarkOnBoth = false;
    }

    const currentSeason = getCurrentSeason();
    const trimmedLabel = activeSeasonLabel.trim();
    const isBareSeasonOnly =
      !trimmedLabel || /^\d{4}\/\d{2}(?:\s*\(\d+\))?$/.test(trimmedLabel);
    if (isBareSeasonOnly) {
      const seasonYear = /^\d{4}\/\d{2}/.exec(trimmedLabel)?.[0] ?? currentSeason;
      setActiveSeasonLabel(`Default Estate Shoot - ${seasonYear}`);
    }

    setDraft(nextDraft);
    setEditingDayId(null);
    setPreviewIndex(0);
    handleReshuffle();
    setActiveTab('cards');
    setSaveNotice('Loaded sample shoot day');
  };

  // Tutorial wizard lifecycle handlers
  const persistTutorialStatus = (status: 'completed' | 'dismissed') => {
    try {
      localStorage.setItem(STORAGE_KEYS.TUTORIAL_STATUS, status);
    } catch {
      // Ignore storage write errors
    }
  };

  const buildTutorialSampleDraft = (): ShootDayDraft => {
    const hasExistingWatermark = Boolean(
      draft.leftWatermarkDataUrl || draft.rightWatermarkDataUrl
    );
    const nextDraft: ShootDayDraft = {
      ...DEFAULT_SHOOT_DAY_DRAFT,
      shootDate: formatTodayShootDate(),
      dayDetails: 'Opening Day (Sample)',
      dayNotes: 'Crisp morning with a light breeze. Sample entry created by the tutorial.',
    };

    if (hasExistingWatermark) {
      nextDraft.leftWatermarkDataUrl = draft.leftWatermarkDataUrl;
      nextDraft.leftWatermarkOpacity = draft.leftWatermarkOpacity;
      nextDraft.leftWatermarkFade = draft.leftWatermarkFade;
      nextDraft.leftWatermarkTone = draft.leftWatermarkTone;
      nextDraft.useSameWatermarkOnBoth = draft.useSameWatermarkOnBoth;
      nextDraft.rightWatermarkDataUrl = draft.rightWatermarkDataUrl;
      nextDraft.rightWatermarkOpacity = draft.rightWatermarkOpacity;
      nextDraft.rightWatermarkFade = draft.rightWatermarkFade;
      nextDraft.rightWatermarkTone = draft.rightWatermarkTone;
    } else if (WATERMARK_PRESETS.length > 0) {
      const firstIdx = Math.floor(Math.random() * WATERMARK_PRESETS.length);
      const secondIdx =
        WATERMARK_PRESETS.length > 1
          ? (firstIdx + 1 + Math.floor(Math.random() * (WATERMARK_PRESETS.length - 1))) %
            WATERMARK_PRESETS.length
          : firstIdx;
      nextDraft.leftWatermarkDataUrl = WATERMARK_PRESETS[firstIdx].src;
      nextDraft.rightWatermarkDataUrl = WATERMARK_PRESETS[secondIdx].src;
      nextDraft.useSameWatermarkOnBoth = false;
    }

    return nextDraft;
  };

  const saveTutorialSampleDay = (): string | null => {
    const season = resolveSeasonNameForSave();
    if (!season) return null;
    const record: ShootDayRecord = {
      id: `day-${Date.now()}-sample`,
      seasonLabel: season,
      updatedAt: new Date().toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      draft,
    };
    setShootDays((prev) => [record, ...prev].slice(0, 5000));
    setEditingDayId(record.id);
    setActiveSeasonLabel(season);
    setSeasonInputText(season);
    setTutorialSampleDayId(record.id);
    setSaveNotice(`Saved sample day to "${season}"`);
    return record.id;
  };

  const handleStartTutorial = () => {
    tutorialSnapshotRef.current = {
      hadExistingData: shootDays.length > 0,
      draft,
      activeSeasonLabel,
      editingDayId,
    };
    setTutorialSampleDayId(null);
    setTutorialHasSeededSample(false);
    setTutorialEndedBySkip(false);
    setTutorialNotice(null);
    setSeasonNameWarning(null);
    setSeasonDropdownOpen(false);
    setActiveSeasonLabel('');
    setSeasonInputText('');
    setIsEditingSeasonName(true);
    setEditingDayId(null);
    setActiveTab('log');
    setTutorialStepIndex(0);
    setTutorialPhase('running');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    focusSeasonInput(false);
  };

  const handleDeclineWelcomeTutorial = () => {
    persistTutorialStatus('dismissed');
    setTutorialPhase('idle');
    setTutorialNotice('Tutorial skipped — you can restart it anytime from Settings.');
  };

  const finishOrPromptTutorialCleanup = (endedBySkip: boolean) => {
    persistTutorialStatus('completed');
    setTutorialEndedBySkip(endedBySkip);
    setSeasonNameWarning(null);
    if (tutorialSampleDayId) {
      setTutorialPhase('cleanup');
      return;
    }
    // Restore unsaved draft & season if user exited before saving the sample day
    if (tutorialSnapshotRef.current?.hadExistingData) {
      const snap = tutorialSnapshotRef.current;
      setDraft(snap.draft);
      setActiveSeasonLabel(snap.activeSeasonLabel);
      setSeasonInputText(snap.activeSeasonLabel);
      setEditingDayId(snap.editingDayId);
      setIsEditingSeasonName(false);
    }
    tutorialSnapshotRef.current = null;
    setTutorialHasSeededSample(false);
    setTutorialPhase('idle');
    if (endedBySkip) {
      setTutorialNotice('Tutorial ended — you can restart it anytime from Settings.');
    }
  };

  const handleTutorialNext = () => {
    const currentStep = TUTORIAL_STEPS[tutorialStepIndex];

    // Step 1 -> Step 2: ensure the new tutorial season has a name before explaining the switcher
    if (currentStep.id === 'season-name') {
      const committed = resolveSeasonNameForSave();
      if (!committed) return;
    }

    const nextIndex = tutorialStepIndex + 1;
    if (nextIndex >= TUTORIAL_STEPS.length) {
      finishOrPromptTutorialCleanup(false);
      return;
    }

    const nextStep = TUTORIAL_STEPS[nextIndex];
    if (nextStep.id === 'day-details' && !tutorialHasSeededSample) {
      setDraft(buildTutorialSampleDraft());
      setEditingDayId(null);
      setPreviewIndex(0);
      setTutorialHasSeededSample(true);
    }

    if (currentStep.id === 'save-day' && tutorialHasSeededSample) {
      if (!tutorialSampleDayId) {
        const savedId = saveTutorialSampleDay();
        if (!savedId) return;
      } else if (editingDayId === tutorialSampleDayId && !isDaySaved) {
        const season = resolveSeasonNameForSave();
        if (!season) return;
        setShootDays((prev) =>
          prev.map((day) =>
            day.id === editingDayId
              ? {
                  ...day,
                  seasonLabel: season,
                  updatedAt: new Date().toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  }),
                  draft,
                }
              : day
          )
        );
      }
    }

    setActiveTab(nextStep.tab);
    setTutorialStepIndex(nextIndex);
  };

  const handleTutorialPrev = () => {
    if (tutorialStepIndex <= 0) return;
    const prevIndex = tutorialStepIndex - 1;
    setActiveTab(TUTORIAL_STEPS[prevIndex].tab);
    setTutorialStepIndex(prevIndex);
  };

  const handleTutorialSkip = () => {
    finishOrPromptTutorialCleanup(true);
  };

  const handleKeepSampleDay = () => {
    setTutorialSampleDayId(null);
    setTutorialHasSeededSample(false);
    tutorialSnapshotRef.current = null;
    setTutorialPhase('idle');
    setTutorialNotice('Sample shoot day kept — you can edit or delete it anytime.');
  };

  const handleRemoveSampleDay = () => {
    const idToRemove = tutorialSampleDayId;
    const snap = tutorialSnapshotRef.current;

    if (idToRemove) {
      setShootDays((prev) => prev.filter((day) => day.id !== idToRemove));
      setExcludedDayIds((prev) => {
        if (!prev.has(idToRemove)) return prev;
        const next = new Set(prev);
        next.delete(idToRemove);
        return next;
      });
    }

    if (snap?.hadExistingData) {
      setDraft(snap.draft);
      setActiveSeasonLabel(snap.activeSeasonLabel);
      setSeasonInputText(snap.activeSeasonLabel);
      setEditingDayId(snap.editingDayId === idToRemove ? null : snap.editingDayId);
      setIsEditingSeasonName(false);
    } else {
      // Preserve the season name the new user typed and reset to a blank draft
      setDraft(createNextDayDraft(null));
      setEditingDayId(null);
      setIsEditingSeasonName(false);
      setActiveTab('log');
    }

    setSeasonNameWarning(null);
    setTutorialSampleDayId(null);
    setTutorialHasSeededSample(false);
    tutorialSnapshotRef.current = null;
    setTutorialPhase('idle');
    setTutorialNotice('Sample shoot day removed — ready to log your first real day.');
  };

  const includedSummaryCount = seasonDays.filter((d) => !excludedDayIds.has(d.id)).length;

  const navItems: Array<{ id: WorkspaceTab; label: string; shortLabel: string; icon: React.ReactNode }> = [
    { id: 'log', label: 'Log Day', shortLabel: 'Log Day', icon: <ClipboardList className="h-4 w-4" aria-hidden="true" /> },
    { id: 'cards', label: 'Shoot Cards', shortLabel: 'Cards', icon: <Printer className="h-4 w-4" aria-hidden="true" /> },
    { id: 'summary', label: 'Season Summary', shortLabel: 'Summary', icon: <BarChart3 className="h-4 w-4" aria-hidden="true" /> },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: <Settings className="h-4 w-4" aria-hidden="true" /> },
  ];

  return (
    <>
      <div className="no-print min-h-screen bg-zinc-100 pb-20 text-zinc-900 transition-colors lg:pb-12 dark:bg-zinc-950 dark:text-zinc-100">
        {/* Top Bar: 3-zone contract */}
        <header
          className={`sticky top-0 border-b border-zinc-200 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95 ${
            seasonDropdownOpen && tutorialPhase === 'running' ? 'z-[45]' : 'z-30'
          }`}
        >
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
            {/* Zone 1: Brand Title */}
            <button
              type="button"
              onClick={() => setActiveTab('log')}
              className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 dark:text-zinc-100"
            >
              <img
                src="./favicon-pheasant.png"
                alt=""
                referrerPolicy="no-referrer"
                className="h-7 w-7 object-contain dark:hidden"
              />
              <img
                src={darkModeCircleIcon}
                alt=""
                referrerPolicy="no-referrer"
                className="hidden h-7 w-7 object-contain dark:block"
              />
              <span>GameBook App</span>
            </button>

            {/* Zone 2: Single-line navigation links */}
            <nav
              aria-label="Main sections"
              className="hidden items-center gap-6 text-sm font-medium text-zinc-600 lg:flex dark:text-zinc-400"
            >
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 dark:hover:text-zinc-100 ${
                      active
                        ? 'font-semibold text-zinc-900 underline underline-offset-8 dark:text-zinc-100'
                        : ''
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: Single contextual primary action */}
            <div className="flex items-center shrink-0">
              {activeTab === 'log' && (
                <button
                  type="button"
                  onClick={editingDayId ? handleUpdateSavedDay : handleSaveNewDay}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4 lg:text-sm dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {editingDayId ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {isDaySaved ? 'Saved' : 'Save Changes'}
                    </>
                  ) : (
                    <>
                      <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                      Save Day
                    </>
                  )}
                </button>
              )}

              {activeTab === 'cards' && (
                <button
                  type="button"
                  disabled={cards.length > 0 && !printResolution.valid}
                  onClick={handlePrintCards}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:bg-zinc-300 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4 lg:text-sm dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Cards
                </button>
              )}

              {activeTab === 'summary' && (
                <button
                  type="button"
                  disabled={includedSummaryCount === 0}
                  onClick={handlePrintCurrentSummaryFromHeader}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:bg-zinc-300 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4 lg:text-sm dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-zinc-700 dark:disabled:text-zinc-400"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Summary
                </button>
              )}

              {activeTab === 'settings' && (
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 lg:min-h-[40px] lg:px-4 lg:text-sm dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Export Backup
                </button>
              )}
            </div>
          </div>

          {/* Single Read-Only / Pencil-Editable Shoot / Season Selector Bar */}
          <div className="border-t border-zinc-200/80 bg-zinc-50/90 dark:border-zinc-800 dark:bg-zinc-900/70">
            <div className="mx-auto flex max-w-7xl flex-col items-center justify-center px-4 py-2 sm:px-6">
              <div
                data-tour="season-bar"
                className="flex w-full min-w-0 items-center gap-1.5 sm:max-w-xl"
              >
                <button
                  type="button"
                  disabled={
                    availableSeasons.length <= 1 ||
                    activeSeasonIndex >= availableSeasons.length - 1 ||
                    (tutorialPhase === 'running' && activeSeasonLabel.trim() === '')
                  }
                  onClick={() => handleCycleSeason('prev')}
                  aria-label="Previous season or shoot"
                  title="Previous season"
                  className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>

                <div
                  data-tour="season-input-group"
                  className="flex min-w-0 flex-1 items-center gap-1.5"
                >
                  <div ref={seasonPickerRef} className="relative flex min-w-0 flex-1 items-center">
                    {isEditingSeasonName ? (
                      <input
                        ref={seasonInputRef}
                        type="text"
                        value={seasonInputText}
                        onChange={(e) => {
                          setSeasonInputText(e.target.value);
                          if (seasonNameWarning && e.target.value.trim()) {
                            setSeasonNameWarning(null);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitSeasonLabelEdit(seasonInputText);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            handleCancelSeasonEdit();
                          }
                        }}
                        placeholder={seasonPlaceholder}
                        aria-label="Edit shoot and season name"
                        className={`min-h-[38px] w-full min-w-0 rounded-lg border bg-white px-3 py-1.5 text-center text-sm font-semibold text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 focus:outline-none focus:ring-2 sm:text-base dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 ${
                          seasonNameWarning
                            ? 'border-amber-500 focus:border-amber-600 focus:ring-amber-500/20 dark:border-amber-500'
                            : 'border-blue-700 focus:border-blue-700 focus:ring-blue-700/15 dark:border-blue-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20'
                        }`}
                      />
                    ) : (
                      <>
                        <div
                          aria-label="Active shoot and season name"
                          className={`flex min-h-[38px] w-full min-w-0 items-center justify-center rounded-lg border bg-white py-1.5 text-center text-sm sm:text-base dark:bg-zinc-950 ${
                            savedSeasons.length > 0 ? 'pl-8 pr-8' : 'px-3'
                          } ${
                            seasonNameWarning
                              ? 'border-amber-500 dark:border-amber-500'
                              : 'border-zinc-300 dark:border-zinc-700'
                          }`}
                        >
                          <span
                            className={`truncate ${
                              activeSeasonLabel.trim()
                                ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                                : 'font-normal text-zinc-400 dark:text-zinc-500'
                            }`}
                          >
                            {activeSeasonLabel.trim() || seasonPlaceholder}
                          </span>
                        </div>

                        {savedSeasons.length > 0 && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => setSeasonDropdownOpen((open) => !open)}
                            aria-label="Show all seasons"
                            aria-expanded={seasonDropdownOpen}
                            aria-haspopup="listbox"
                            title="Switch season"
                            className="absolute right-1 flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform ${seasonDropdownOpen ? 'rotate-180' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </>
                    )}

                    {!isEditingSeasonName && seasonDropdownOpen && (
                      <div
                        role="listbox"
                        aria-label="Saved seasons"
                        className="absolute left-0 right-0 top-full z-[45] mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
                      >
                        {availableSeasons.map((season) => {
                          const isActive = season === activeSeasonLabel;
                          const isUnsaved = isActive && isCurrentSeasonUnsaved;
                          return (
                            <button
                              key={season || '__blank-new__'}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => handleSelectSeason(season)}
                              className={`flex min-h-[40px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition-colors ${
                                isActive
                                  ? 'bg-blue-50 font-semibold text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                                  : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                              }`}
                            >
                              <span className="truncate">
                                {season.trim() || 'New season (unnamed)'}
                              </span>
                              <span className="flex shrink-0 items-center gap-1.5">
                                {isUnsaved && (
                                  <span className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400">
                                    New
                                  </span>
                                )}
                                {isActive && (
                                  <Check
                                    className="h-4 w-4 text-blue-700 dark:text-blue-400"
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {isEditingSeasonName ? (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => commitSeasonLabelEdit(seasonInputText)}
                      aria-label="Save season name"
                      title="Save season name"
                      className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg bg-blue-700 text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleBeginSeasonEdit}
                      aria-label="Edit season name"
                      title="Rename this shoot / season"
                      className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {isViewingMostRecentSeason ? (
                  <button
                    type="button"
                    disabled={isCurrentSeasonUnsaved}
                    onClick={handleStartNewSeason}
                    aria-label="New season"
                    title={
                      isCurrentSeasonUnsaved
                        ? 'Name and save a day before creating another season'
                        : 'New season'
                    }
                    className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCycleSeason('next')}
                    aria-label="Next season or shoot"
                    title="Next season"
                    className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {seasonNameWarning && (
                <div
                  role="alert"
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 sm:max-w-xl dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span>{seasonNameWarning}</span>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:pt-6">
          {driveSync.showReconnectBanner && (
            <div
              role="status"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <span className="min-w-0 flex-1">
                Auto-sync is on — reconnect Google Drive to check for updates from other devices.
              </span>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={driveSync.uiState.isSigningIn}
                  onClick={() => void driveSync.uiState.onSignIn()}
                  className="inline-flex min-h-[34px] items-center rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {driveSync.uiState.isSigningIn ? 'Connecting…' : 'Reconnect'}
                </button>
                <button
                  type="button"
                  onClick={driveSync.dismissReconnectBanner}
                  aria-label="Dismiss reconnect notice"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {tutorialNotice && (
            <div
              role="status"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/60 dark:text-blue-100"
            >
              <span>{tutorialNotice}</span>
              <button
                type="button"
                onClick={() => setTutorialNotice(null)}
                aria-label="Dismiss notification"
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/60"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {saveNotice && activeTab !== 'log' && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-200"
            >
              {saveNotice}
            </div>
          )}

          {activeTab === 'log' && (
            <LogDayTab
              draft={draft}
              onChangeDraft={setDraft}
              parsedGuns={parsedGuns}
              knownGunNames={knownGunNames}
              regularGuns={currentSeasonRegularGuns}
              previousDayGuns={previousDayGuns}
              activeSeasonLabel={activeSeasonLabel}
              seasonDays={seasonDays}
              editingDayId={editingDayId}
              isDaySaved={isDaySaved}
              saveNotice={saveNotice}
              onSelectDay={handleSelectSavedDay}
              onNewBlankDay={handleNewBlankDay}
              onSaveNewDay={handleSaveNewDay}
              onUpdateDay={handleUpdateSavedDay}
              onDeleteDay={handleDeleteSavedDay}
              onUploadGunPanePhoto={handleUploadGunPanePhoto}
            />
          )}

          {activeTab === 'cards' && (
            <ShootCardsTab
              draft={draft}
              onChangeDraft={setDraft}
              seasonLabel={activeSeasonLabel}
              seasonDays={seasonDays}
              editingDayId={editingDayId}
              onSelectDay={handleSelectSavedDay}
              spec={spec}
              hasGunNames={cards.length > 0}
              cards={printableCards}
              previewCard={previewCard}
              previewIndex={previewIndex}
              onChangePreviewIndex={setPreviewIndex}
              onReshuffle={handleReshuffle}
              printMode={printMode}
              onChangePrintMode={setPrintMode}
              singlePage={singlePage}
              onChangeSinglePage={setSinglePage}
              rangeText={rangeText}
              onChangeRangeText={setRangeText}
              blankCopyCount={blankCopyCount}
              onChangeBlankCopyCount={setBlankCopyCount}
              isDaySaved={isDaySaved}
              isEditingSavedDay={Boolean(editingDayId)}
              onSaveDay={editingDayId ? handleUpdateSavedDay : handleSaveNewDay}
              onPrintCards={handlePrintCards}
              watermarkFocusSignal={watermarkFocusSignal}
            />
          )}

          {activeTab === 'summary' && (
            <SeasonSummaryTab
              activeSeasonLabel={activeSeasonLabel}
              seasonDays={seasonDays}
              excludedDayIds={excludedDayIds}
              onToggleDayIncluded={handleToggleDayIncluded}
              onSetAllIncluded={handleSetAllIncluded}
              releasedEntries={currentSeasonReleasedEntries}
              onChangeReleasedEntries={handleChangeReleasedEntries}
              regularGuns={currentSeasonRegularGuns}
              onChangeRegularGuns={handleChangeRegularGuns}
              appearance={summaryAppearance}
              onChangeAppearance={setSummaryAppearance}
              onEditDay={handleEditDayFromSummary}
              onStartLoggingFirstDay={() => {
                handleNewBlankDay();
                setActiveTab('log');
              }}
              onPrintSummary={handlePrintSummary}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              themeMode={themeMode}
              onChangeThemeMode={setThemeMode}
              savedDaysCount={shootDays.length}
              buildCurrentBackup={() =>
                buildBackupPayload(
                  draft,
                  shootDays,
                  releasedBySeason,
                  activeSeasonLabel,
                  regularGunsBySeason
                )
              }
              pendingBackup={pendingBackup}
              backupError={backupError}
              onExportLocalFile={handleExportBackup}
              onBackupFileSelected={(e) => void handleBackupFileSelected(e)}
              onBackupLoaded={(payload) => {
                setBackupError(null);
                setPendingBackup(payload);
              }}
              onApplyBackup={applyPendingBackup}
              onCancelPendingBackup={() => setPendingBackup(null)}
              onResetSampleDay={handleResetSampleDay}
              onRestartTutorial={handleStartTutorial}
              onNotify={(msg) => setSaveNotice(msg)}
              needRefresh={appUpdater.needRefresh}
              updateCheckStatus={appUpdater.checkStatus}
              isClearingCache={appUpdater.isClearingCache}
              buildLabel={appUpdater.buildLabel}
              onCheckForUpdate={() => void appUpdater.checkForUpdate()}
              onApplyUpdate={() => void appUpdater.applyUpdate()}
              onClearCacheAndReload={() => void appUpdater.clearCacheAndReload()}
              pwaInstall={pwaInstall}
              driveSync={driveSync.uiState}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav
          aria-label="Mobile sections"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          <div className="grid grid-cols-4">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'font-semibold text-blue-700 dark:text-blue-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  {item.icon}
                  <span className="whitespace-nowrap">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <AppUpdateBanner
          visible={appUpdater.showUpdateBanner}
          onUpdate={() => void appUpdater.applyUpdate()}
          onDismiss={appUpdater.dismissBanner}
        />
        <OfflineIndicator />
      </div>

      {/* Duplicate date safeguard */}
      <DuplicateDateModal
        isOpen={duplicateMatches.length > 0}
        dateLabel={draft.shootDate.trim() || 'this date'}
        matches={duplicateMatches}
        onCancel={() => setDuplicateMatches([])}
        onOverwrite={handleOverwriteDuplicateDay}
        onAddExtra={() => {
          const season = resolveSeasonNameForSave();
          if (season) performSaveNewDay(season);
        }}
      />

      {/* Startup Google Drive sync conflict resolver */}
      <StartupConflictsModal
        isOpen={driveSync.startupConflicts.length > 0}
        conflicts={driveSync.startupConflicts}
        newMergedCount={driveSync.startupNewMergedCount}
        onResolveAll={(choices) => void driveSync.resolveStartupConflicts(choices)}
        onCancel={driveSync.dismissStartupConflicts}
      />

      {/* New day remote duplicate warning */}
      <RemoteDuplicateWarningModal
        isOpen={Boolean(driveSync.pendingNewDayConflict)}
        dateLabel={
          driveSync.pendingNewDayConflict?.draftRecord.draft.shootDate.trim() || 'this date'
        }
        seasonLabel={driveSync.pendingNewDayConflict?.season ?? activeSeasonLabel}
        matches={driveSync.pendingNewDayConflict?.matches ?? []}
        onCancel={driveSync.clearPendingNewDayConflict}
        onOverwriteRemote={(targetRemoteId) => {
          const pending = driveSync.pendingNewDayConflict;
          driveSync.clearPendingNewDayConflict();
          if (pending) {
            performSaveNewDay(pending.season, {
              targetRemoteId,
              overwriteMatching: true,
            });
          }
        }}
        onAddExtra={() => {
          const pending = driveSync.pendingNewDayConflict;
          driveSync.clearPendingNewDayConflict();
          if (pending) {
            performSaveNewDay(pending.season, { overwriteMatching: false });
          }
        }}
      />

      {/* Interactive First-Run Tutorial Wizard */}
      <TutorialWelcomeModal
        isOpen={tutorialPhase === 'welcome'}
        onAccept={handleStartTutorial}
        onDecline={handleDeclineWelcomeTutorial}
      />

      <input
        ref={quickPhotoInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleQuickPhotoSelected(e)}
        className="hidden"
      />

      {tutorialPhase === 'running' && (
        <TutorialOverlay
          step={(() => {
            const current = TUTORIAL_STEPS[tutorialStepIndex];
            if (current.id === 'settings-overview' && pwaInstall.canShowInstallUI) {
              return {
                ...current,
                description: `${current.description} You can also install GameBook App on this device to run it offline from your home screen or desktop.`,
              };
            }
            return current;
          })()}
          stepIndex={tutorialStepIndex}
          totalSteps={TUTORIAL_STEPS.length}
          onPrev={handleTutorialPrev}
          onNext={handleTutorialNext}
          onSkip={handleTutorialSkip}
        />
      )}

      <TutorialCleanupModal
        isOpen={tutorialPhase === 'cleanup'}
        endedBySkip={tutorialEndedBySkip}
        onKeep={handleKeepSampleDay}
        onRemove={handleRemoveSampleDay}
      />

      {/* Print Containers */}
      {seasonPrintReport ? (
        <SeasonSummaryPrintSheet
          report={seasonPrintReport}
          appearance={summaryAppearance}
          regularGuns={currentSeasonRegularGuns}
        />
      ) : (
        <PrintDeck
          draft={draft}
          seasonLabel={activeSeasonLabel}
          spec={spec}
          cardsToPrint={cardsToPrint}
        />
      )}
    </>
  );
}

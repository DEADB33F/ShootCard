export type PaperPresetId = 'a5' | 'a6';

export interface PaperSpec {
  id: PaperPresetId;
  label: string;
  shortLabel: string;
  description: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  panelWidthMm: number;
  panelHeightMm: number;
}

export type CardFontStyle = 'editorial' | 'clean';

export type PrintSelectionMode = 'all' | 'single' | 'range';

export type WatermarkTone = 'color' | 'bw' | 'sepia';

export type WorkspaceTab = 'log' | 'cards' | 'summary' | 'settings';

export type ThemeMode = 'light' | 'auto' | 'dark';

export interface QuarryEntry {
  id: string;
  name: string;
  quantity: string; // Kept as string so blank '' and '0' are distinct during editing
  note: string;
}

export interface ShootDayDraft {
  shootDate: string;
  dayDetails: string; // e.g. "Beater's Day", "Family Day", "Day #4"
  dayNotes: string; // Weather conditions, wind, standout drives, etc.
  quarryItems: QuarryEntry[];
  shotCount: string; // Optional; blank means not counted / hidden
  showShotAverage: boolean;
  gunsHeader: string;
  highlightTopName: boolean;
  gunsListRaw: string;
  paperPreset: PaperPresetId;
  fontStyle: CardFontStyle;
  showFoldLine: boolean; // Applies to both preview and printout
  leftWatermarkDataUrl: string | null;
  leftWatermarkOpacity: number;
  leftWatermarkFade: number;
  leftWatermarkTone: WatermarkTone;
  useSameWatermarkOnBoth: boolean;
  rightWatermarkDataUrl: string | null;
  rightWatermarkOpacity: number;
  rightWatermarkFade: number;
  rightWatermarkTone: WatermarkTone;
}

export interface ShootDayRecord {
  id: string;
  seasonLabel: string; // Single descriptor from top field, e.g. "Vimy Ridge Shoot - 2026/27"
  updatedAt: string;
  draft: ShootDayDraft;
}

export interface GeneratedShootCard {
  copyNumber: number; // 1-indexed (used internally for page range selection)
  recipientName: string;
  orderedNames: string[]; // recipientName at index 0, randomized remainder
}

export interface BagMetrics {
  visibleItems: Array<QuarryEntry & { numericQty: number }>;
  totalBag: number;
  numericShots: number | null;
  shotAverageLabel: string | null; // e.g. "4/1" or "5.5/1"
}

export interface ReleasedQuarryEntry {
  id: string;
  name: string;
  quantity: string;
}

export type ReleasedBySeasonMap = Record<string, ReleasedQuarryEntry[]>;

export type RegularGunsBySeasonMap = Record<string, string[]>;

export interface SeasonQuarryTotal {
  name: string;
  total: number;
  daysRecorded: number;
  released: number | null;
  returnPercent: number | null;
}

export interface SeasonDayRow {
  id: string;
  seasonLabel: string;
  dayDetails: string;
  shootDate: string;
  totalBag: number;
  shots: number | null;
  ratioLabel: string | null;
  gunsCount: number;
  notes: string;
  quarrySummary: string;
}

export interface SeasonSummaryReport {
  seasonLabel: string;
  daysCount: number;
  totalBag: number;
  totalShotsCounted: number;
  bagOnCountedDays: number;
  countedDaysCount: number;
  seasonRatioLabel: string | null;
  totalReleased: number | null;
  overallReturnPercent: number | null;
  quarryTotals: SeasonQuarryTotal[];
  days: SeasonDayRow[];
}

export interface SeasonSummaryAppearance {
  headerTitle: string;
  headerSubtitle: string;
  headerImageDataUrl: string | null;
  headerImageTone: WatermarkTone;
  watermarkDataUrl: string | null;
  watermarkOpacity: number;
  watermarkFade: number;
  watermarkTone: WatermarkTone;
  showRegularGunsOnPrint: boolean;
}

export interface AppDefaults {
  defaultPaperPreset: PaperPresetId;
  defaultQuarryNames: string[];
}

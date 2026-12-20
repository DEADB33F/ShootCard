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

export interface QuarryEntry {
  id: string;
  name: string;
  quantity: string; // Kept as string so blank '' and '0' are distinct during editing
  note: string;
}

export interface CardDraft {
  eventTitle: string;
  eventDate: string;
  locationOrHost: string;
  leftNotes: string;
  quarryItems: QuarryEntry[];
  shotCount: string; // Optional; blank means not counted / hidden
  showShotAverage: boolean;
  rightHeader: string;
  highlightTopName: boolean;
  namesRaw: string;
  paperPreset: PaperPresetId;
  fontStyle: CardFontStyle;
  showFoldGuideOnPreview: boolean;
  showFoldGuideInPrint: boolean;
  showCopyNumber: boolean;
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

export type WatermarkTone = 'color' | 'bw' | 'sepia';

export interface GeneratedCardCopy {
  copyNumber: number; // 1-indexed
  recipientName: string;
  orderedNames: string[]; // recipientName at index 0, randomized remainder
}

export interface SavedTemplate {
  id: string;
  name: string;
  updatedAt: string;
  season?: string;
  draft: CardDraft;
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

export interface SeasonQuarryTotal {
  name: string;
  total: number;
  daysRecorded: number;
  released: number | null;
  returnPercent: number | null;
}

export interface SeasonDayRow {
  id: string;
  title: string;
  date: string;
  location: string;
  season: string;
  totalBag: number;
  shots: number | null;
  ratioLabel: string | null;
  gunsCount: number;
  notes: string;
  quarrySummary: string;
}

export interface SeasonSummaryReport {
  seasonLabel?: string;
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
  headerImageDataUrl: string | null;
  headerImageTone: WatermarkTone;
  watermarkDataUrl: string | null;
  watermarkOpacity: number;
  watermarkFade: number;
  watermarkTone: WatermarkTone;
}

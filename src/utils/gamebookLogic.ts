import type {
  BagMetrics,
  GeneratedShootCard,
  PaperPresetId,
  PaperSpec,
  PrintSelectionMode,
  QuarryEntry,
  RegularGunsBySeasonMap,
  ReleasedBySeasonMap,
  ReleasedQuarryEntry,
  SeasonDayRow,
  SeasonQuarryTotal,
  SeasonSummaryAppearance,
  SeasonSummaryReport,
  ShootDayDraft,
  ShootDayRecord,
  ThemeMode,
  WatermarkTone,
} from '../types/gamebook';

export const PAPER_SPECS: Record<PaperPresetId, PaperSpec> = {
  a6: {
    id: 'a6',
    label: 'A6 Pre-Scored Cardstock (148 × 105 mm)',
    shortLabel: 'A6 Cardstock · 148×105 mm',
    description: 'Opens flat to 148 × 105 mm (two 74 × 105 mm inside leafs).',
    sheetWidthMm: 148,
    sheetHeightMm: 105,
    panelWidthMm: 74,
    panelHeightMm: 105,
  },
  a5: {
    id: 'a5',
    label: 'A5 Pre-Scored Cardstock (210 × 148 mm)',
    shortLabel: 'A5 Cardstock · 210×148 mm',
    description: 'Opens flat to 210 × 148 mm (two 105 × 148 mm inside leafs).',
    sheetWidthMm: 210,
    sheetHeightMm: 148,
    panelWidthMm: 105,
    panelHeightMm: 148,
  },
};

const STARTER_QUARRY_NAMES = ['Pheasants', 'Partridge', 'Duck', 'Woodcock', 'Various'];

export const DEFAULT_SHOOT_DAY_DRAFT: ShootDayDraft = {
  shootDate: '',
  dayDetails: '',
  dayNotes: '',
  quarryItems: [
    { id: 'q-1', name: 'Pheasants', quantity: '93', note: '1 White' },
    { id: 'q-2', name: 'Partridge', quantity: '12', note: '2 English' },
    { id: 'q-3', name: 'Duck', quantity: '0', note: '' },
    { id: 'q-4', name: 'Woodcock', quantity: '', note: '' },
    { id: 'q-5', name: 'Various', quantity: '', note: '' },
  ],
  shotCount: '420',
  showShotAverage: true,
  gunsHeader: 'Guns & Guests',
  highlightTopName: true,
  gunsListRaw: [
    'Hooray Henry',
    'Trustfund Tom',
    'Gilet George',
    'Rupert Redtrousers',
    'Cityboy Cyril',
    'Lowshot Laurence',
  ].join('\n'),
  paperPreset: 'a6',
  fontStyle: 'clean',
  showFoldLine: false,
  swapPanes: false,
  leftWatermarkDataUrl: null,
  leftWatermarkOpacity: 0.14,
  leftWatermarkFade: 0,
  leftWatermarkTone: 'color',
  useSameWatermarkOnBoth: true,
  rightWatermarkDataUrl: null,
  rightWatermarkOpacity: 0.14,
  rightWatermarkFade: 0,
  rightWatermarkTone: 'color',
};

export const DEFAULT_SEASON_SUMMARY_APPEARANCE: SeasonSummaryAppearance = {
  headerTitle: '',
  headerSubtitle: 'Season Summary',
  headerImageDataUrl: null,
  headerImageTone: 'color',
  watermarkDataUrl: null,
  watermarkOpacity: 0.12,
  watermarkFade: 0,
  watermarkTone: 'color',
  showRegularGunsOnPrint: true,
};

export function sanitizeThemeMode(input: unknown): ThemeMode {
  if (input === 'light' || input === 'dark' || input === 'auto') return input;
  return 'auto';
}

/**
 * Builds a fresh shoot-day draft carrying over all card, layout, watermark,
 * and quarry species settings from the given template day (or built-in starter
 * defaults when no saved days exist yet). Date is set to today and day-specific
 * values (details, quarry counts/notes, shot count, day notes, gun names) are cleared.
 */
export function createNextDayDraft(templateDay?: ShootDayRecord | null): ShootDayDraft {
  const source = templateDay ? templateDay.draft : DEFAULT_SHOOT_DAY_DRAFT;
  const quarryNames =
    templateDay && templateDay.draft.quarryItems.length > 0
      ? templateDay.draft.quarryItems
          .map((q) => q.name.trim())
          .filter(Boolean)
      : STARTER_QUARRY_NAMES;
  const finalNames = quarryNames.length > 0 ? quarryNames : STARTER_QUARRY_NAMES;
  const nowId = Date.now();

  return {
    shootDate: formatTodayShootDate(),
    dayDetails: '',
    dayNotes: '',
    quarryItems: finalNames.map((name, idx) => ({
      id: `q-${nowId}-${idx}`,
      name,
      quantity: '',
      note: '',
    })),
    shotCount: '',
    showShotAverage: source.showShotAverage,
    gunsHeader: source.gunsHeader,
    highlightTopName: source.highlightTopName,
    gunsListRaw: '',
    paperPreset: source.paperPreset,
    fontStyle: source.fontStyle,
    showFoldLine: source.showFoldLine,
    swapPanes: Boolean(source.swapPanes),
    leftWatermarkDataUrl: source.leftWatermarkDataUrl,
    leftWatermarkOpacity: source.leftWatermarkOpacity,
    leftWatermarkFade: source.leftWatermarkFade,
    leftWatermarkTone: source.leftWatermarkTone,
    useSameWatermarkOnBoth: source.useSameWatermarkOnBoth,
    rightWatermarkDataUrl: source.rightWatermarkDataUrl,
    rightWatermarkOpacity: source.rightWatermarkOpacity,
    rightWatermarkFade: source.rightWatermarkFade,
    rightWatermarkTone: source.rightWatermarkTone,
  };
}

export function normalizePaperPreset(raw: unknown): PaperPresetId {
  if (raw === 'a6' || raw === 'a5') return raw;
  return DEFAULT_SHOOT_DAY_DRAFT.paperPreset;
}

function normalizeWatermarkTone(raw: unknown, fallback: WatermarkTone): WatermarkTone {
  if (raw === 'bw' || raw === 'sepia' || raw === 'color') return raw;
  return fallback;
}

function sanitizeQuarryItems(raw: unknown): QuarryEntry[] {
  if (!Array.isArray(raw)) return DEFAULT_SHOOT_DAY_DRAFT.quarryItems;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id : `q-${idx}-${Date.now()}`,
      name: typeof item.name === 'string' ? item.name : '',
      quantity:
        typeof item.quantity === 'string'
          ? item.quantity
          : typeof item.quantity === 'number'
            ? String(item.quantity)
            : '',
      note: typeof item.note === 'string' ? item.note : '',
    }));
}

export function sanitizeShootDayDraft(rawInput: unknown): ShootDayDraft {
  if (!rawInput || typeof rawInput !== 'object') {
    return DEFAULT_SHOOT_DAY_DRAFT;
  }
  const raw = rawInput as Record<string, unknown>;

  return {
    shootDate:
      typeof raw.shootDate === 'string'
        ? raw.shootDate
        : DEFAULT_SHOOT_DAY_DRAFT.shootDate,
    dayDetails:
      typeof raw.dayDetails === 'string'
        ? raw.dayDetails
        : DEFAULT_SHOOT_DAY_DRAFT.dayDetails,
    dayNotes:
      typeof raw.dayNotes === 'string'
        ? raw.dayNotes
        : DEFAULT_SHOOT_DAY_DRAFT.dayNotes,
    quarryItems: sanitizeQuarryItems(raw.quarryItems),
    shotCount:
      typeof raw.shotCount === 'string'
        ? raw.shotCount
        : typeof raw.shotCount === 'number'
          ? String(raw.shotCount)
          : DEFAULT_SHOOT_DAY_DRAFT.shotCount,
    showShotAverage:
      typeof raw.showShotAverage === 'boolean'
        ? raw.showShotAverage
        : DEFAULT_SHOOT_DAY_DRAFT.showShotAverage,
    gunsHeader:
      typeof raw.gunsHeader === 'string'
        ? raw.gunsHeader
        : DEFAULT_SHOOT_DAY_DRAFT.gunsHeader,
    highlightTopName:
      typeof raw.highlightTopName === 'boolean'
        ? raw.highlightTopName
        : DEFAULT_SHOOT_DAY_DRAFT.highlightTopName,
    gunsListRaw:
      typeof raw.gunsListRaw === 'string'
        ? raw.gunsListRaw
        : DEFAULT_SHOOT_DAY_DRAFT.gunsListRaw,
    paperPreset: normalizePaperPreset(raw.paperPreset),
    fontStyle: raw.fontStyle === 'editorial' || raw.fontStyle === 'clean'
      ? raw.fontStyle
      : DEFAULT_SHOOT_DAY_DRAFT.fontStyle,
    showFoldLine:
      typeof raw.showFoldLine === 'boolean'
        ? raw.showFoldLine
        : DEFAULT_SHOOT_DAY_DRAFT.showFoldLine,
    swapPanes:
      typeof raw.swapPanes === 'boolean'
        ? raw.swapPanes
        : false,
    leftWatermarkDataUrl:
      typeof raw.leftWatermarkDataUrl === 'string' && raw.leftWatermarkDataUrl.length > 0
        ? raw.leftWatermarkDataUrl
        : null,
    leftWatermarkOpacity:
      typeof raw.leftWatermarkOpacity === 'number' && Number.isFinite(raw.leftWatermarkOpacity)
        ? Math.max(0.03, Math.min(1, raw.leftWatermarkOpacity))
        : DEFAULT_SHOOT_DAY_DRAFT.leftWatermarkOpacity,
    leftWatermarkFade:
      typeof raw.leftWatermarkFade === 'number' && Number.isFinite(raw.leftWatermarkFade)
        ? Math.max(0, Math.min(100, raw.leftWatermarkFade))
        : DEFAULT_SHOOT_DAY_DRAFT.leftWatermarkFade,
    leftWatermarkTone: normalizeWatermarkTone(
      raw.leftWatermarkTone,
      DEFAULT_SHOOT_DAY_DRAFT.leftWatermarkTone
    ),
    useSameWatermarkOnBoth:
      typeof raw.useSameWatermarkOnBoth === 'boolean'
        ? raw.useSameWatermarkOnBoth
        : DEFAULT_SHOOT_DAY_DRAFT.useSameWatermarkOnBoth,
    rightWatermarkDataUrl:
      typeof raw.rightWatermarkDataUrl === 'string' && raw.rightWatermarkDataUrl.length > 0
        ? raw.rightWatermarkDataUrl
        : null,
    rightWatermarkOpacity:
      typeof raw.rightWatermarkOpacity === 'number' && Number.isFinite(raw.rightWatermarkOpacity)
        ? Math.max(0.03, Math.min(1, raw.rightWatermarkOpacity))
        : DEFAULT_SHOOT_DAY_DRAFT.rightWatermarkOpacity,
    rightWatermarkFade:
      typeof raw.rightWatermarkFade === 'number' && Number.isFinite(raw.rightWatermarkFade)
        ? Math.max(0, Math.min(100, raw.rightWatermarkFade))
        : DEFAULT_SHOOT_DAY_DRAFT.rightWatermarkFade,
    rightWatermarkTone: normalizeWatermarkTone(
      raw.rightWatermarkTone,
      DEFAULT_SHOOT_DAY_DRAFT.rightWatermarkTone
    ),
  };
}

export function toggleSwapPanesDraft(prev: ShootDayDraft): ShootDayDraft {
  const effectiveRightDataUrl = prev.useSameWatermarkOnBoth
    ? prev.leftWatermarkDataUrl
    : prev.rightWatermarkDataUrl;
  return {
    ...prev,
    swapPanes: !prev.swapPanes,
    leftWatermarkDataUrl: effectiveRightDataUrl,
    leftWatermarkOpacity: prev.rightWatermarkOpacity,
    leftWatermarkFade: prev.rightWatermarkFade,
    leftWatermarkTone: prev.rightWatermarkTone,
    rightWatermarkDataUrl: prev.leftWatermarkDataUrl,
    rightWatermarkOpacity: prev.leftWatermarkOpacity,
    rightWatermarkFade: prev.leftWatermarkFade,
    rightWatermarkTone: prev.leftWatermarkTone,
  };
}

export function sanitizeShootDayRecords(input: unknown): ShootDayRecord[] {
  if (!Array.isArray(input)) return [];
  const results: ShootDayRecord[] = [];
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (!obj.draft || typeof obj.draft !== 'object') continue;
    const rawDraft = obj.draft as Record<string, unknown>;
    if (!Array.isArray(rawDraft.quarryItems)) continue;

    const draft = sanitizeShootDayDraft(rawDraft);
    const updatedAt =
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt
        : new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });

    const seasonLabel =
      typeof obj.seasonLabel === 'string' && obj.seasonLabel.trim()
        ? obj.seasonLabel.trim()
        : inferSeasonFromDate(draft.shootDate || updatedAt);

    const id =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id
        : `day-${Date.now()}-${results.length}`;

    results.push({
      id,
      seasonLabel,
      updatedAt,
      draft,
    });
  }
  return results;
}

export function sanitizeSeasonAppearance(input: unknown): SeasonSummaryAppearance {
  if (!input || typeof input !== 'object') {
    return DEFAULT_SEASON_SUMMARY_APPEARANCE;
  }
  const raw = input as Partial<SeasonSummaryAppearance>;
  return {
    headerTitle: typeof raw.headerTitle === 'string' ? raw.headerTitle : '',
    headerSubtitle:
      typeof raw.headerSubtitle === 'string'
        ? raw.headerSubtitle
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.headerSubtitle,
    headerImageDataUrl:
      typeof raw.headerImageDataUrl === 'string' && raw.headerImageDataUrl.length > 0
        ? raw.headerImageDataUrl
        : null,
    headerImageTone: normalizeWatermarkTone(
      raw.headerImageTone,
      DEFAULT_SEASON_SUMMARY_APPEARANCE.headerImageTone
    ),
    watermarkDataUrl:
      typeof raw.watermarkDataUrl === 'string' && raw.watermarkDataUrl.length > 0
        ? raw.watermarkDataUrl
        : null,
    watermarkOpacity:
      typeof raw.watermarkOpacity === 'number' && Number.isFinite(raw.watermarkOpacity)
        ? Math.max(0.03, Math.min(1, raw.watermarkOpacity))
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.watermarkOpacity,
    watermarkFade:
      typeof raw.watermarkFade === 'number' && Number.isFinite(raw.watermarkFade)
        ? Math.max(0, Math.min(100, raw.watermarkFade))
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.watermarkFade,
    watermarkTone: normalizeWatermarkTone(
      raw.watermarkTone,
      DEFAULT_SEASON_SUMMARY_APPEARANCE.watermarkTone
    ),
    showRegularGunsOnPrint:
      typeof raw.showRegularGunsOnPrint === 'boolean'
        ? raw.showRegularGunsOnPrint
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.showRegularGunsOnPrint,
  };
}

export function getWatermarkMaskStyle(fadePercent: number): {
  WebkitMaskImage?: string;
  maskImage?: string;
  WebkitMaskComposite?: string;
  maskComposite?: string;
  WebkitMaskRepeat?: string;
  maskRepeat?: string;
  WebkitMaskSize?: string;
  maskSize?: string;
} {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(fadePercent) ? fadePercent : 0));
  if (clamped <= 0) return {};
  const edge = +(2 + (clamped / 100) * 32).toFixed(1);
  const hMask = `linear-gradient(to right, transparent 0%, #000 ${edge}%, #000 ${(100 - edge).toFixed(1)}%, transparent 100%)`;
  const vMask = `linear-gradient(to bottom, transparent 0%, #000 ${edge}%, #000 ${(100 - edge).toFixed(1)}%, transparent 100%)`;
  const combined = `${hMask}, ${vMask}`;
  return {
    WebkitMaskImage: combined,
    maskImage: combined,
    WebkitMaskComposite: 'source-in',
    maskComposite: 'intersect',
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskSize: '100% 100%',
    maskSize: '100% 100%',
  };
}

export function getWatermarkFilter(tone: WatermarkTone): string | undefined {
  if (tone === 'bw') return 'grayscale(100%)';
  if (tone === 'sepia') return 'sepia(100%)';
  return undefined;
}

export interface DateProximityCheck {
  isWithinTwoDays: boolean;
  parsed: boolean;
  diffDays: number | null;
  message: string | null;
}

export function formatTodayShootDate(now: Date = new Date()): string {
  return now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function parseShootDate(dateText: string): Date | null {
  const trimmed = dateText.trim();
  if (!trimmed) return null;

  let parsedDate: Date | null = null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    parsedDate = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  if (!parsedDate) {
    const slashMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/.exec(trimmed);
    if (slashMatch) {
      const a = Number(slashMatch[1]);
      const b = Number(slashMatch[2]);
      let year = Number(slashMatch[3]);
      if (year < 100) year += 2000;
      if (b >= 1 && b <= 12 && a >= 1 && a <= 31) {
        parsedDate = new Date(year, b - 1, a);
      } else if (a >= 1 && a <= 12 && b >= 1 && b <= 31) {
        parsedDate = new Date(year, a - 1, b);
      }
    }
  }

  if (!parsedDate) {
    const normalized = trimmed
      .replace(/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s+/i, '')
      .replace(/(\d+)(st|nd|rd|th)\b/gi, '$1');
    const ms = Date.parse(normalized);
    if (!Number.isNaN(ms)) {
      const d = new Date(ms);
      parsedDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    }
  }

  if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
    return null;
  }

  return new Date(parsedDate.getFullYear(), parsedDate.getMonth(), parsedDate.getDate());
}

export function getSeasonLabelForDate(date: Date): string {
  const year = date.getFullYear();
  const month = date.getMonth();
  if (month >= 7) {
    return `${year}/${String(year + 1).slice(-2)}`;
  }
  return `${year - 1}/${String(year).slice(-2)}`;
}

export function getCurrentSeason(now: Date = new Date()): string {
  return getSeasonLabelForDate(now);
}

export function inferSeasonFromDate(dateText: string, fallbackNow: Date = new Date()): string {
  const parsed = parseShootDate(dateText);
  return getSeasonLabelForDate(parsed ?? fallbackNow);
}

export function getRecordSeasonLabel(record: ShootDayRecord): string {
  const explicit = record.seasonLabel?.trim();
  if (explicit) return explicit;
  return inferSeasonFromDate(record.draft.shootDate || record.updatedAt);
}

export function listAvailableSeasons(
  records: ShootDayRecord[],
  extraSeasons: string[] = []
): string[] {
  const set = new Set<string>();
  for (const s of extraSeasons) {
    const trimmed = s.trim();
    if (trimmed) set.add(trimmed);
  }
  for (const rec of records) {
    set.add(getRecordSeasonLabel(rec));
  }
  return Array.from(set).sort((a, b) => {
    const yearA = Number((/(\d{4})/.exec(a) ?? [])[1] ?? NaN);
    const yearB = Number((/(\d{4})/.exec(b) ?? [])[1] ?? NaN);
    if (Number.isFinite(yearA) && Number.isFinite(yearB) && yearA !== yearB) {
      return yearB - yearA;
    }
    if (Number.isFinite(yearA) && !Number.isFinite(yearB)) return -1;
    if (!Number.isFinite(yearA) && Number.isFinite(yearB)) return 1;
    return b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' });
  });
}

export function sortShootDaysChronologically(records: ShootDayRecord[]): ShootDayRecord[] {
  return records
    .map((record, idx) => ({
      record,
      idx,
      time: parseShootDate(record.draft.shootDate || record.updatedAt)?.getTime() ?? null,
    }))
    .sort((a, b) => {
      if (a.time !== null && b.time !== null && a.time !== b.time) {
        return a.time - b.time;
      }
      if (a.time !== null && b.time === null) return -1;
      if (a.time === null && b.time !== null) return 1;
      return a.idx - b.idx;
    })
    .map((item) => item.record);
}

/**
 * Returns the most recent saved day in the active season (chronologically last),
 * or if the active season has no saved days yet, the most recent day from earlier seasons.
 */
export function findMostRecentDay(
  allRecords: ShootDayRecord[],
  activeSeasonLabel: string
): ShootDayRecord | null {
  if (allRecords.length === 0) return null;
  const targetSeason = activeSeasonLabel.trim();
  const inSeason = sortShootDaysChronologically(
    allRecords.filter((rec) => getRecordSeasonLabel(rec) === targetSeason)
  );
  if (inSeason.length > 0) {
    return inSeason[inSeason.length - 1];
  }
  const seasons = listAvailableSeasons(allRecords);
  for (const season of seasons) {
    if (season === targetSeason) continue;
    const days = sortShootDaysChronologically(
      allRecords.filter((rec) => getRecordSeasonLabel(rec) === season)
    );
    if (days.length > 0) {
      return days[days.length - 1];
    }
  }
  return null;
}

/**
 * Returns the guns list from the most recent saved day that has at least one gun name,
 * checking the active season first and falling back to earlier seasons.
 */
export function findMostRecentGunsList(
  allRecords: ShootDayRecord[],
  activeSeasonLabel: string
): string[] {
  if (allRecords.length === 0) return [];
  const targetSeason = activeSeasonLabel.trim();
  const inSeason = sortShootDaysChronologically(
    allRecords.filter((rec) => getRecordSeasonLabel(rec) === targetSeason)
  );
  for (let i = inSeason.length - 1; i >= 0; i--) {
    const names = parseGunsList(inSeason[i].draft.gunsListRaw);
    if (names.length > 0) return names;
  }
  const seasons = listAvailableSeasons(allRecords);
  for (const season of seasons) {
    if (season === targetSeason) continue;
    const days = sortShootDaysChronologically(
      allRecords.filter((rec) => getRecordSeasonLabel(rec) === season)
    );
    for (let i = days.length - 1; i >= 0; i--) {
      const names = parseGunsList(days[i].draft.gunsListRaw);
      if (names.length > 0) return names;
    }
  }
  return [];
}

export function renameSeasonInRecords(
  records: ShootDayRecord[],
  oldLabel: string,
  newLabel: string
): ShootDayRecord[] {
  const from = oldLabel.trim();
  const to = newLabel.trim();
  if (!from || !to || from === to) return records;
  return records.map((rec) =>
    getRecordSeasonLabel(rec) === from ? { ...rec, seasonLabel: to } : rec
  );
}

export function renameSeasonInReleasedMap(
  releasedBySeason: ReleasedBySeasonMap,
  oldLabel: string,
  newLabel: string
): ReleasedBySeasonMap {
  const from = oldLabel.trim();
  const to = newLabel.trim();
  if (!from || !to || from === to || !(from in releasedBySeason)) {
    return releasedBySeason;
  }
  const next: ReleasedBySeasonMap = { ...releasedBySeason };
  const moving = next[from] ?? [];
  delete next[from];
  if (to in next && Array.isArray(next[to]) && next[to].length > 0) {
    // Merge entries by species name when renaming into an existing season label
    const byKey = new Map<string, ReleasedQuarryEntry>();
    for (const entry of [...next[to], ...moving]) {
      const key = entry.name.trim().toLowerCase() || entry.id;
      if (!byKey.has(key)) {
        byKey.set(key, entry);
      }
    }
    next[to] = Array.from(byKey.values());
  } else {
    next[to] = moving;
  }
  return next;
}

export function renameSeasonInRegularGunsMap(
  regularGunsBySeason: RegularGunsBySeasonMap,
  oldLabel: string,
  newLabel: string
): RegularGunsBySeasonMap {
  const from = oldLabel.trim();
  const to = newLabel.trim();
  if (!from || !to || from === to || !(from in regularGunsBySeason)) {
    return regularGunsBySeason;
  }
  const next: RegularGunsBySeasonMap = { ...regularGunsBySeason };
  const moving = next[from] ?? [];
  delete next[from];
  if (to in next && Array.isArray(next[to]) && next[to].length > 0) {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const name of [...next[to], ...moving]) {
      const cleaned = name.trim();
      const key = cleaned.toLowerCase();
      if (!cleaned || seen.has(key)) continue;
      seen.add(key);
      merged.push(cleaned);
    }
    next[to] = merged;
  } else {
    next[to] = moving;
  }
  return next;
}

/**
 * Aggregates unique gun names across all saved shoot days, ranked by frequency
 * then alphabetically, to power instant autocomplete on Log Day.
 */
export function collectKnownGunNames(records: ShootDayRecord[]): string[] {
  const counts = new Map<string, { displayName: string; count: number }>();
  for (const rec of records) {
    const names = parseGunsList(rec.draft.gunsListRaw);
    for (const name of names) {
      const key = name.trim().toLowerCase();
      if (!key) continue;
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, { displayName: name.trim(), count: 1 });
      }
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))
    .map((entry) => entry.displayName);
}

export function slugifySeasonLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getDateMatchKey(dateText: string): string | null {
  const trimmed = dateText.trim();
  if (!trimmed) return null;
  const parsed = parseShootDate(trimmed);
  if (parsed) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return `raw:${trimmed.toLowerCase().replace(/\s+/g, ' ')}`;
}

export function findSavedDaysWithMatchingDate(
  records: ShootDayRecord[],
  dateText: string,
  excludeId?: string | null
): ShootDayRecord[] {
  const targetKey = getDateMatchKey(dateText);
  if (!targetKey) return [];
  return records.filter(
    (rec) => rec.id !== excludeId && getDateMatchKey(rec.draft.shootDate) === targetKey
  );
}

export function checkDateWithinTwoDays(
  dateText: string,
  referenceNow: Date = new Date()
): DateProximityCheck {
  const trimmed = dateText.trim();
  if (!trimmed) {
    return {
      isWithinTwoDays: false,
      parsed: false,
      diffDays: null,
      message: 'Date is blank — set a date before saving.',
    };
  }

  const parsedDate = parseShootDate(trimmed);
  if (!parsedDate) {
    return {
      isWithinTwoDays: false,
      parsed: false,
      diffDays: null,
      message: 'Could not verify date format.',
    };
  }

  const todayMidnight = new Date(
    referenceNow.getFullYear(),
    referenceNow.getMonth(),
    referenceNow.getDate()
  );
  const diffDays = Math.round(
    (parsedDate.getTime() - todayMidnight.getTime()) / 86400000
  );
  const absDiff = Math.abs(diffDays);

  if (absDiff <= 2) {
    return {
      isWithinTwoDays: true,
      parsed: true,
      diffDays,
      message: null,
    };
  }

  const direction = diffDays < 0 ? `${absDiff} days ago` : `${absDiff} days ahead`;
  return {
    isWithinTwoDays: false,
    parsed: true,
    diffDays,
    message: `Date is ${direction}.`,
  };
}

export function compressWatermarkImage(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round((img.width || maxDim) * scale));
        const targetH = Math.max(1, Math.round((img.height || maxDim) * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const prefersAlpha =
          file.type === 'image/png' ||
          file.type === 'image/svg+xml' ||
          file.type === 'image/webp';
        const outputMime = prefersAlpha ? 'image/png' : 'image/jpeg';
        const compressed =
          outputMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL('image/jpeg', 0.84);
        resolve(compressed);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function parsePositiveInt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.round(parsed);
}

export function formatShotRatio(shots: number, totalBag: number): string | null {
  if (shots <= 0 || totalBag <= 0) return null;
  const ratio = shots / totalBag;
  const rounded = Number(ratio.toFixed(1));
  return `${rounded}/1`;
}

export function computeBagMetrics(
  items: QuarryEntry[],
  shotCountRaw: string,
  showShotAverage: boolean
): BagMetrics {
  const visibleItems: Array<QuarryEntry & { numericQty: number }> = [];
  let totalBag = 0;

  for (const item of items) {
    const qty = parsePositiveInt(item.quantity);
    if (qty > 0 && item.name.trim().length > 0) {
      visibleItems.push({ ...item, numericQty: qty });
      totalBag += qty;
    }
  }

  const parsedShots = parsePositiveInt(shotCountRaw);
  const numericShots = parsedShots > 0 ? parsedShots : null;
  const shotAverageLabel =
    showShotAverage && numericShots !== null && totalBag > 0
      ? formatShotRatio(numericShots, totalBag)
      : null;

  return {
    visibleItems,
    totalBag,
    numericShots,
    shotAverageLabel,
  };
}

export function buildSeasonSummary(
  records: ShootDayRecord[],
  seasonLabel: string,
  releasedEntries: ReleasedQuarryEntry[] = []
): SeasonSummaryReport {
  const quarryMap = new Map<string, { displayName: string; total: number; daysRecorded: number }>();
  const days: SeasonDayRow[] = [];

  let totalBag = 0;
  let totalShotsCounted = 0;
  let bagOnCountedDays = 0;
  let countedDaysCount = 0;

  for (const record of sortShootDaysChronologically(records)) {
    const metrics = computeBagMetrics(
      record.draft.quarryItems ?? [],
      record.draft.shotCount ?? '',
      true
    );
    const guns = parseGunsList(record.draft.gunsListRaw ?? '');

    totalBag += metrics.totalBag;
    if (metrics.numericShots !== null) {
      totalShotsCounted += metrics.numericShots;
      bagOnCountedDays += metrics.totalBag;
      countedDaysCount += 1;
    }

    for (const q of metrics.visibleItems) {
      const key = q.name.trim().toLowerCase();
      const existing = quarryMap.get(key);
      if (existing) {
        existing.total += q.numericQty;
        existing.daysRecorded += 1;
      } else {
        quarryMap.set(key, {
          displayName: q.name.trim(),
          total: q.numericQty,
          daysRecorded: 1,
        });
      }
    }

    days.push({
      id: record.id,
      seasonLabel: getRecordSeasonLabel(record),
      dayDetails: record.draft.dayDetails.trim(),
      shootDate: record.draft.shootDate.trim() || record.updatedAt,
      totalBag: metrics.totalBag,
      shots: metrics.numericShots,
      ratioLabel: formatShotRatio(metrics.numericShots ?? 0, metrics.totalBag),
      gunsCount: guns.length,
      notes: record.draft.dayNotes.trim(),
      quarrySummary: metrics.visibleItems
        .map((q) => `${q.name.trim()} ${q.numericQty}`)
        .join(', '),
    });
  }

  const releasedMap = new Map<string, { displayName: string; released: number }>();
  let totalReleasedSum = 0;
  let hasAnyReleased = false;

  for (const entry of releasedEntries) {
    const cleanName = entry.name.trim();
    const qty = Number(String(entry.quantity).trim());
    if (!cleanName || !Number.isFinite(qty) || qty <= 0) continue;
    const key = cleanName.toLowerCase();
    hasAnyReleased = true;
    totalReleasedSum += qty;
    const existing = releasedMap.get(key);
    if (existing) {
      existing.released += qty;
    } else {
      releasedMap.set(key, { displayName: cleanName, released: qty });
    }
    if (!quarryMap.has(key)) {
      quarryMap.set(key, {
        displayName: cleanName,
        total: 0,
        daysRecorded: 0,
      });
    }
  }

  const quarryTotals: SeasonQuarryTotal[] = Array.from(quarryMap.entries())
    .map(([key, entry]) => {
      const releasedInfo = releasedMap.get(key);
      const released = releasedInfo && releasedInfo.released > 0 ? releasedInfo.released : null;
      return {
        name: entry.displayName,
        total: entry.total,
        daysRecorded: entry.daysRecorded,
        released,
        returnPercent: released !== null ? (entry.total / released) * 100 : null,
      };
    })
    .sort((a, b) => b.total - a.total || (b.released ?? 0) - (a.released ?? 0));

  const totalReleased = hasAnyReleased && totalReleasedSum > 0 ? totalReleasedSum : null;
  const overallReturnPercent =
    totalReleased !== null ? (totalBag / totalReleased) * 100 : null;

  return {
    seasonLabel: seasonLabel.trim(),
    daysCount: records.length,
    totalBag,
    totalShotsCounted,
    bagOnCountedDays,
    countedDaysCount,
    seasonRatioLabel: formatShotRatio(totalShotsCounted, bagOnCountedDays),
    totalReleased,
    overallReturnPercent,
    quarryTotals,
    days,
  };
}

export function formatReturnPercent(pct: number | null): string | null {
  if (pct === null || !Number.isFinite(pct)) return null;
  return `${pct.toFixed(1).replace(/\.0$/, '')}%`;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value == null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSeasonSummaryCsv(report: SeasonSummaryReport): string {
  const lines: string[] = [];

  lines.push('SEASON SUMMARY');
  if (report.seasonLabel) {
    lines.push(['Shoot / Season', report.seasonLabel].map(escapeCsvCell).join(','));
  }
  lines.push(['Total Shoot Days', report.daysCount].map(escapeCsvCell).join(','));
  lines.push(['Total Head / Bag', report.totalBag].map(escapeCsvCell).join(','));
  lines.push(
    ['Total Shots (Counted Days)', report.countedDaysCount > 0 ? report.totalShotsCounted : 'Not recorded']
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    ['Season Shot Ratio', report.seasonRatioLabel ?? 'N/A'].map(escapeCsvCell).join(',')
  );
  if (report.totalReleased !== null) {
    lines.push(['Total Birds Released', report.totalReleased].map(escapeCsvCell).join(','));
    lines.push(
      ['Overall Return %', formatReturnPercent(report.overallReturnPercent) ?? 'N/A']
        .map(escapeCsvCell)
        .join(',')
    );
  }
  lines.push('');

  lines.push('QUARRY TOTALS');
  if (report.totalReleased !== null) {
    lines.push(['Quarry', 'Total Bag', 'Days Recorded', 'Released', 'Return %'].map(escapeCsvCell).join(','));
    for (const q of report.quarryTotals) {
      lines.push(
        [
          q.name,
          q.total,
          q.daysRecorded,
          q.released ?? '',
          formatReturnPercent(q.returnPercent) ?? '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  } else {
    lines.push(['Quarry', 'Total Bag', 'Days Recorded'].map(escapeCsvCell).join(','));
    for (const q of report.quarryTotals) {
      lines.push([q.name, q.total, q.daysRecorded].map(escapeCsvCell).join(','));
    }
  }
  lines.push('');

  lines.push('SHOOT DAYS LEDGER');
  lines.push(
    ['Shoot / Season', 'Date', 'Details', 'Guns', 'Total Bag', 'Shots', 'Ratio', 'Quarry Breakdown', 'Notes']
      .map(escapeCsvCell)
      .join(',')
  );
  for (const d of report.days) {
    lines.push(
      [
        d.seasonLabel,
        d.shootDate,
        d.dayDetails,
        d.gunsCount,
        d.totalBag,
        d.shots ?? '',
        d.ratioLabel ?? '',
        d.quarrySummary,
        d.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}

export function parseGunsList(raw: string): string[] {
  const lines = raw
    .split(/\r?\n|,/)
    .map((entry) => entry.replace(/^\s*\d+[\.\)\-:]\s*/, '').trim())
    .filter((entry) => entry.length > 0);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const name of lines) {
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(name);
    }
  }
  return unique;
}

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fisherYatesShuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generatePersonalizedCards(
  gunNames: string[],
  shuffleSeed: number
): GeneratedShootCard[] {
  return gunNames.map((recipient, idx) => {
    const others = gunNames.filter((_, otherIdx) => otherIdx !== idx);
    const rng = createSeededRng(shuffleSeed + (idx + 1) * 7919);
    const randomizedOthers = fisherYatesShuffle(others, rng);
    return {
      copyNumber: idx + 1,
      recipientName: recipient,
      orderedNames: [recipient, ...randomizedOthers],
    };
  });
}

export interface PageRangeResolution {
  valid: boolean;
  pages: number[];
  error?: string;
}

export function resolvePrintPages(
  mode: PrintSelectionMode,
  singlePage: number,
  rangeText: string,
  totalPages: number
): PageRangeResolution {
  if (totalPages <= 0) {
    return { valid: false, pages: [], error: 'Add at least 1 name to generate cards.' };
  }

  if (mode === 'all') {
    return {
      valid: true,
      pages: Array.from({ length: totalPages }, (_, i) => i + 1),
    };
  }

  if (mode === 'single') {
    if (!Number.isInteger(singlePage) || singlePage < 1 || singlePage > totalPages) {
      return {
        valid: false,
        pages: [],
        error: `Choose a card number between 1 and ${totalPages}.`,
      };
    }
    return { valid: true, pages: [singlePage] };
  }

  const cleaned = rangeText.trim();
  if (!cleaned) {
    return {
      valid: false,
      pages: [],
      error: `Enter a range such as 1-${Math.min(4, totalPages)} or 2, 5-7.`,
    };
  }

  const tokens = cleaned.split(',').map((t) => t.trim()).filter(Boolean);
  const pageSet = new Set<number>();

  for (const token of tokens) {
    const singleMatch = /^(\d+)$/.exec(token);
    if (singleMatch) {
      const n = Number(singleMatch[1]);
      if (n < 1 || n > totalPages) {
        return {
          valid: false,
          pages: [],
          error: `Card ${n} is out of range (1–${totalPages}).`,
        };
      }
      pageSet.add(n);
      continue;
    }

    const rangeMatch = /^(\d+)\s*[-–]\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end > totalPages || start > end) {
        return {
          valid: false,
          pages: [],
          error: `Range "${token}" must sit within 1–${totalPages}.`,
        };
      }
      for (let p = start; p <= end; p++) {
        pageSet.add(p);
      }
      continue;
    }

    return {
      valid: false,
      pages: [],
      error: `Invalid format "${token}". Use e.g. 1-5 or 2, 4-6.`,
    };
  }

  const pages = Array.from(pageSet).sort((a, b) => a - b);
  return { valid: true, pages };
}

export interface AutoFitResult {
  fontSizeMm: number;
  topNameSizeMm: number;
  lineHeight: number;
  rowGapMm: number;
  paddingXMm: number;
  paddingYMm: number;
  useTwoColumns: boolean;
}

export function computeAutoFitNamesLayout(
  names: string[],
  spec: PaperSpec,
  hasHeader: boolean
): AutoFitResult {
  const count = Math.max(1, names.length);
  const longestChars = names.reduce((max, n) => Math.max(max, n.length), 10);

  const scaleFactor = spec.panelHeightMm / 105;
  const paddingXMm = +(6.5 * scaleFactor).toFixed(2);
  const paddingYMm = +(6.5 * scaleFactor).toFixed(2);
  const headerReserveMm = hasHeader ? 10.5 * scaleFactor : 2 * scaleFactor;
  const footerReserveMm = 2.5 * scaleFactor;
  const availableHeightMm = spec.panelHeightMm - paddingYMm * 2 - headerReserveMm - footerReserveMm;
  const availableWidthMm = spec.panelWidthMm - paddingXMm * 2;

  const widthConstrainedFontMm = availableWidthMm / Math.max(8, longestChars * 0.54);
  const effectiveSlots = count + 0.35;
  const slotHeightMm = availableHeightMm / effectiveSlots;

  const minReadableFontMm = 2.45 * scaleFactor;
  const maxComfortableFontMm = 4.35 * scaleFactor;

  let fontSizeMm = Math.min(
    maxComfortableFontMm,
    widthConstrainedFontMm,
    slotHeightMm * 0.68
  );

  let useTwoColumns = false;
  if (fontSizeMm < minReadableFontMm && count >= 18) {
    useTwoColumns = true;
    const colSlots = Math.ceil((count - 1) / 2) + 1.4;
    const twoColSlotHeight = availableHeightMm / colSlots;
    const twoColWidthFont = (availableWidthMm / 2 - 2) / Math.max(8, longestChars * 0.54);
    fontSizeMm = Math.min(3.5 * scaleFactor, twoColWidthFont, twoColSlotHeight * 0.68);
  }

  fontSizeMm = Math.max(2.2 * scaleFactor, Math.min(maxComfortableFontMm, fontSizeMm));
  const topNameSizeMm = Math.min(fontSizeMm * 1.16, 4.8 * scaleFactor);
  const lineHeight = 1.22;

  const totalTextHeight = topNameSizeMm * lineHeight + (count - 1) * fontSizeMm * lineHeight;
  const remainingGapBudget = Math.max(0, availableHeightMm - totalTextHeight);
  const rowGapMm = useTwoColumns
    ? Math.min(2.2 * scaleFactor, remainingGapBudget / Math.max(1, Math.ceil(count / 2)))
    : Math.min(2.8 * scaleFactor, remainingGapBudget / Math.max(1, count));

  return {
    fontSizeMm: +fontSizeMm.toFixed(2),
    topNameSizeMm: +topNameSizeMm.toFixed(2),
    lineHeight,
    rowGapMm: +Math.max(0.45, rowGapMm).toFixed(2),
    paddingXMm,
    paddingYMm,
    useTwoColumns,
  };
}

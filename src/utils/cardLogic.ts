import type {
  BagMetrics,
  CardDraft,
  GeneratedCardCopy,
  PaperPresetId,
  PaperSpec,
  PrintSelectionMode,
  QuarryEntry,
  ReleasedQuarryEntry,
  SavedTemplate,
  SeasonDayRow,
  SeasonQuarryTotal,
  SeasonSummaryAppearance,
  SeasonSummaryReport,
} from '../types/card';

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
    description: 'Opens flat to 210 × 148 mm (two 105 x 148 mm leafs)',
    sheetWidthMm: 210,
    sheetHeightMm: 148,
    panelWidthMm: 105,
    panelHeightMm: 148,
  },
};

export const DEFAULT_CARD_DRAFT: CardDraft = {
  eventTitle: '',
  eventDate: '',
  locationOrHost: '',
  leftNotes:
    '',
  quarryItems: [
    { id: 'q-1', name: 'Pheasants', quantity: '93', note: '' },
    { id: 'q-2', name: 'Partridge', quantity: '12', note: '' },
    { id: 'q-3', name: 'Duck', quantity: '0', note: '' },
    { id: 'q-4', name: 'Woodcock', quantity: '', note: '' },
    { id: 'q-5', name: 'Various', quantity: '', note: '' },
  ],
  shotCount: '420',
  showShotAverage: true,
  rightHeader: 'Guns & Guests',
  highlightTopName: true,
  namesRaw: [
    'James Bradwell',
    'James Dickens',
    'Gavin Pond',
    'Alan Ibbotson',
    'Andrew Hatfield',
    'Ben Smith',
    'Bill Musson',
    'Bill Scorror',
    'Meg Sweet',
    'Tom Leaman',
  ].join('\n'),
  paperPreset: 'a6',
  fontStyle: 'clean',
  showFoldGuideOnPreview: true,
  showFoldGuideInPrint: false,
  showCopyNumber: false,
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
  headerImageDataUrl: null,
  headerImageTone: 'color',
  watermarkDataUrl: null,
  watermarkOpacity: 0.12,
  watermarkFade: 0,
  watermarkTone: 'color',
};

export function sanitizeSeasonAppearance(input: unknown): SeasonSummaryAppearance {
  if (!input || typeof input !== 'object') {
    return DEFAULT_SEASON_SUMMARY_APPEARANCE;
  }
  const raw = input as Partial<SeasonSummaryAppearance>;
  return {
    headerTitle: typeof raw.headerTitle === 'string' ? raw.headerTitle : '',
    headerImageDataUrl:
      typeof raw.headerImageDataUrl === 'string' && raw.headerImageDataUrl.length > 0
        ? raw.headerImageDataUrl
        : null,
    headerImageTone:
      raw.headerImageTone === 'bw' || raw.headerImageTone === 'sepia'
        ? raw.headerImageTone
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.headerImageTone,
    watermarkDataUrl:
      typeof raw.watermarkDataUrl === 'string' && raw.watermarkDataUrl.length > 0
        ? raw.watermarkDataUrl
        : null,
    watermarkOpacity:
      typeof raw.watermarkOpacity === 'number' && Number.isFinite(raw.watermarkOpacity)
        ? Math.max(0.03, Math.min(0.75, raw.watermarkOpacity))
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.watermarkOpacity,
    watermarkFade:
      typeof raw.watermarkFade === 'number' && Number.isFinite(raw.watermarkFade)
        ? Math.max(0, Math.min(100, raw.watermarkFade))
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.watermarkFade,
    watermarkTone:
      raw.watermarkTone === 'bw' || raw.watermarkTone === 'sepia'
        ? raw.watermarkTone
        : DEFAULT_SEASON_SUMMARY_APPEARANCE.watermarkTone,
  };
}

/**
 * Returns CSS mask styles that linearly fade all four edges of a watermark
 * image while preserving its rectangular shape. Returns {} when fade is 0.
 */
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

/**
 * Returns CSS filter value for optional B&W or sepia watermark rendering.
 */
export function getWatermarkFilter(tone: CardDraft['leftWatermarkTone']): string | undefined {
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

/**
 * Formats a Date into a clean shoot-card date string matching the default style.
 */
export function formatTodayShootDate(now: Date = new Date()): string {
  return now.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Parses common human-entered dates (e.g. "Friday, 18 December 2026", "18/12/2026", "2026-12-18").
 */
export function parseShootDate(dateText: string): Date | null {
  const trimmed = dateText.trim();
  if (!trimmed) return null;

  let parsedDate: Date | null = null;

  // 1. ISO YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (isoMatch) {
    parsedDate = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  // 2. UK / Commonwealth DD/MM/YYYY or DD-MM-YYYY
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

  // 3. Natural prose date (strip weekday & ordinal suffixes like "18th")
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

/**
 * Formats a UK-style shooting season label for a given date.
 * Aug–Dec maps to "YYYY/(YY+1)", Jan–Jul maps to "(YYYY-1)/YY".
 */
export function getSeasonLabelForDate(date: Date): string {
  const year = date.getFullYear();
  const month = date.getMonth(); // 0 = Jan, 7 = Aug
  if (month >= 7) {
    return `${year}/${String(year + 1).slice(-2)}`;
  }
  return `${year - 1}/${String(year).slice(-2)}`;
}

/**
 * Returns the active shooting season label for today (or a supplied date).
 */
export function getCurrentSeason(now: Date = new Date()): string {
  return getSeasonLabelForDate(now);
}

/**
 * Infers a shooting season label from a card's date text, falling back to `fallbackNow`.
 */
export function inferSeasonFromDate(dateText: string, fallbackNow: Date = new Date()): string {
  const parsed = parseShootDate(dateText);
  return getSeasonLabelForDate(parsed ?? fallbackNow);
}

/**
 * Resolves a saved shoot day's assigned season, inferring from its date if unset.
 */
export function getTemplateSeason(tpl: SavedTemplate): string {
  const explicit = tpl.season?.trim();
  if (explicit) return explicit;
  return inferSeasonFromDate(tpl.draft.eventDate || tpl.updatedAt);
}

/**
 * Lists distinct season labels sorted newest-first (by leading year, then descending text).
 */
export function listAvailableSeasons(
  templates: SavedTemplate[],
  extraSeasons: string[] = []
): string[] {
  const set = new Set<string>();
  for (const s of extraSeasons) {
    const trimmed = s.trim();
    if (trimmed) set.add(trimmed);
  }
  for (const tpl of templates) {
    set.add(getTemplateSeason(tpl));
  }
  return Array.from(set).sort((a, b) => {
    const yearA = Number((/^(\d{4})/.exec(a) ?? [])[1] ?? NaN);
    const yearB = Number((/^(\d{4})/.exec(b) ?? [])[1] ?? NaN);
    if (Number.isFinite(yearA) && Number.isFinite(yearB) && yearA !== yearB) {
      return yearB - yearA;
    }
    if (Number.isFinite(yearA) && !Number.isFinite(yearB)) return -1;
    if (!Number.isFinite(yearA) && Number.isFinite(yearB)) return 1;
    return b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' });
  });
}

/**
 * Converts a season label (e.g. "2026/27") into a filename-safe slug ("2026-27").
 */
export function slugifySeasonLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalizes a shoot date into a stable comparison key (YYYY-MM-DD when parseable).
 */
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

/**
 * Finds already-saved shoot days that share the same calendar date as `dateText`.
 */
export function findSavedDaysWithMatchingDate(
  templates: SavedTemplate[],
  dateText: string
): SavedTemplate[] {
  const targetKey = getDateMatchKey(dateText);
  if (!targetKey) return [];
  return templates.filter((tpl) => getDateMatchKey(tpl.draft.eventDate) === targetKey);
}

/**
 * Parses common human-entered dates (e.g. "Friday, 18 December 2026", "18/12/2026", "2026-12-18")
 * and checks whether the date sits within +/- 2 calendar days of `referenceNow`.
 */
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
      message: 'Date is blank — remember to set today’s shoot date.',
    };
  }

  const parsedDate = parseShootDate(trimmed);
  if (!parsedDate) {
    return {
      isWithinTwoDays: false,
      parsed: false,
      diffDays: null,
      message: 'Could not verify if this date is within 2 days of today.',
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
    message: `Card date is ${direction} (more than 2 days from today).`,
  };
}

/**
 * Compresses an uploaded watermark image file to fit cleanly in localStorage
 * while preserving transparency for PNG/SVG/WebP files.
 */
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

/**
 * Formats shot-to-bag ratio to at most 1 decimal place (e.g. 4/1 or 5.5/1).
 */
export function formatShotRatio(shots: number, totalBag: number): string | null {
  if (shots <= 0 || totalBag <= 0) return null;
  const ratio = shots / totalBag;
  const rounded = Number(ratio.toFixed(1));
  return `${rounded}/1`;
}

/**
 * Filters quarry items to positive quantities, sums total bag, and calculates
 * optional shot count & hit average ratio.
 */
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

/**
 * Aggregates saved shoot cards into an end-of-season summary report.
 */
export function buildSeasonSummary(
  templates: SavedTemplate[],
  seasonLabel?: string,
  releasedEntries: ReleasedQuarryEntry[] = []
): SeasonSummaryReport {
  const quarryMap = new Map<string, { displayName: string; total: number; daysRecorded: number }>();
  const days: SeasonDayRow[] = [];

  let totalBag = 0;
  let totalShotsCounted = 0;
  let bagOnCountedDays = 0;
  let countedDaysCount = 0;

  for (const tpl of templates) {
    const metrics = computeBagMetrics(
      tpl.draft.quarryItems ?? [],
      tpl.draft.shotCount ?? '',
      true
    );
    const names = parseNamesList(tpl.draft.namesRaw ?? '');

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
      id: tpl.id,
      title: tpl.draft.eventTitle.trim() || tpl.name || 'Untitled Shoot Day',
      date: tpl.draft.eventDate.trim() || tpl.updatedAt,
      location: tpl.draft.locationOrHost.trim(),
      season: getTemplateSeason(tpl),
      totalBag: metrics.totalBag,
      shots: metrics.numericShots,
      ratioLabel: formatShotRatio(metrics.numericShots ?? 0, metrics.totalBag),
      gunsCount: names.length,
      notes: tpl.draft.leftNotes.trim(),
      quarrySummary: metrics.visibleItems
        .map((q) => `${q.name.trim()} ${q.numericQty}`)
        .join(', '),
    });
  }

  // Merge released counts by species name (case-insensitive)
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

  // Sort days chronologically ascending (first day of the season at the top)
  const sortedDays = days
    .map((day, idx) => ({
      day,
      idx,
      time: parseShootDate(day.date)?.getTime() ?? null,
    }))
    .sort((a, b) => {
      if (a.time !== null && b.time !== null && a.time !== b.time) {
        return a.time - b.time;
      }
      if (a.time !== null && b.time === null) return -1;
      if (a.time === null && b.time !== null) return 1;
      return a.idx - b.idx;
    })
    .map((item) => item.day);

  return {
    seasonLabel: seasonLabel?.trim() || undefined,
    daysCount: templates.length,
    totalBag,
    totalShotsCounted,
    bagOnCountedDays,
    countedDaysCount,
    seasonRatioLabel: formatShotRatio(totalShotsCounted, bagOnCountedDays),
    totalReleased,
    overallReturnPercent,
    quarryTotals,
    days: sortedDays,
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
    lines.push(['Season', report.seasonLabel].map(escapeCsvCell).join(','));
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
    ['Season', 'Date', 'Shoot / Estate', 'Location', 'Guns', 'Total Bag', 'Shots', 'Ratio', 'Quarry Breakdown', 'Notes']
      .map(escapeCsvCell)
      .join(',')
  );
  for (const d of report.days) {
    lines.push(
      [
        d.season,
        d.date,
        d.title,
        d.location,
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

/**
 * Parses a raw multi-line or comma-separated roster into clean trimmed names.
 */
export function parseNamesList(raw: string): string[] {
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

export function generatePersonalizedDeck(
  names: string[],
  shuffleSeed: number
): GeneratedCardCopy[] {
  return names.map((recipient, idx) => {
    const others = names.filter((_, otherIdx) => otherIdx !== idx);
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
  const footerReserveMm = 4.5 * scaleFactor;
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

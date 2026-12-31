import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowDownUp,
  BarChart3,
  Bell,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import darkModeCircleIcon from '../assets/images/gamecard-icon-120-circle.png';
import { OfflineIndicator, PWAInstallButton } from '../components/PWAStatus';
import { SeasonBagChart } from '../components/SeasonBagChart';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { ShootDayRecord, ThemeMode } from '../types/gamebook';
import {
  buildSeasonSummary,
  computeBagMetrics,
  formatReturnPercent,
  getRecordSeasonLabel,
  listAvailableSeasons,
  parseGunsList,
  sanitizeThemeMode,
  sortShootDaysChronologically,
} from '../utils/gamebookLogic';
import {
  DriveAuthError,
  downloadGameBookDriveBackup,
  getDriveFileMeta,
  initDriveAuth,
  signInForGoogleDrive,
  signOutGoogleDrive,
} from '../utils/googleDrive';
import {
  type GameBookBackupPayload,
  idbDelete,
  idbGet,
  idbSet,
  STORAGE_KEYS,
} from '../utils/storage';
import {
  buildGoogleDriveShareUrl,
  findNewlyAddedDays,
  formatSyncTimeAgo,
  parseGoogleDriveFileId,
} from '../utils/syncLogic';
import { ViewerDayDetail } from './ViewerDayDetail';

type ViewerTab = 'overview' | 'days' | 'seasons' | 'settings';

interface ViewerConfig {
  rawLink: string;
  fileId: string;
  notificationsEnabled: boolean;
}

interface ViewerCacheRecord {
  fileId: string;
  fileName: string;
  modifiedTime?: string;
  lastCheckedAt: string;
  knownDayIds: string[];
  payload: GameBookBackupPayload;
}

const CHECK_THROTTLE_MS = 60 * 1000;
const FOREGROUND_POLL_MS = 10 * 60 * 1000;

function loadThemeMode(): ThemeMode {
  try {
    return sanitizeThemeMode(localStorage.getItem(STORAGE_KEYS.THEME_MODE));
  } catch {
    return 'auto';
  }
}

function loadViewerConfig(): ViewerConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.VIEWER_CONFIG);
    if (!raw) return { rawLink: '', fileId: '', notificationsEnabled: false };
    const parsed = JSON.parse(raw) as Partial<ViewerConfig>;
    return {
      rawLink: typeof parsed.rawLink === 'string' ? parsed.rawLink : '',
      fileId: typeof parsed.fileId === 'string' ? parsed.fileId : '',
      notificationsEnabled: Boolean(parsed.notificationsEnabled),
    };
  } catch {
    return { rawLink: '', fileId: '', notificationsEnabled: false };
  }
}

function saveViewerConfig(cfg: ViewerConfig): void {
  try {
    localStorage.setItem(STORAGE_KEYS.VIEWER_CONFIG, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors
  }
}

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
  { value: 'light', label: 'Light', icon: <Sun className="h-4 w-4" aria-hidden="true" /> },
  { value: 'auto', label: 'Auto', icon: <Monitor className="h-4 w-4" aria-hidden="true" /> },
  { value: 'dark', label: 'Dark', icon: <Moon className="h-4 w-4" aria-hidden="true" /> },
];

export const ViewerApp: React.FC = () => {
  const [config, setConfig] = useState<ViewerConfig>(loadViewerConfig);
  const [linkInput, setLinkInput] = useState<string>(() => loadViewerConfig().rawLink);
  const [editingLink, setEditingLink] = useState(false);

  const [cache, setCache] = useState<ViewerCacheRecord | null>(null);
  const [cacheLoaded, setCacheLoaded] = useState(false);

  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ViewerTab>('overview');
  const [selectedSeason, setSelectedSeason] = useState<string>('');
  const [selectedDay, setSelectedDay] = useState<ShootDayRecord | null>(null);
  const [daySearch, setDaySearch] = useState('');
  const [newestFirst, setNewestFirst] = useState(true);
  const [newDaysAlert, setNewDaysAlert] = useState<ShootDayRecord[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadThemeMode);

  const pwaInstall = usePWAInstall();
  const lastCheckAttemptRef = useRef<number>(0);
  const cacheRef = useRef<ViewerCacheRecord | null>(null);
  const configRef = useRef<ViewerConfig>(config);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    cacheRef.current = cache;
  }, [cache]);
  useEffect(() => {
    configRef.current = config;
  }, [config]);
  useEffect(() => {
    tokenRef.current = driveToken;
  }, [driveToken]);

  // Apply theme mode and persist shared preference
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = themeMode === 'dark' || (themeMode === 'auto' && media.matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    try {
      localStorage.setItem(STORAGE_KEYS.THEME_MODE, themeMode);
    } catch {
      // Ignore storage errors
    }
    if (themeMode !== 'auto') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [themeMode]);

  // Hydrate cached gamebook snapshot from IndexedDB
  useEffect(() => {
    let active = true;
    void (async () => {
      const stored = await idbGet<ViewerCacheRecord>(STORAGE_KEYS.VIEWER_CACHE);
      if (!active) return;
      if (stored && stored.payload && Array.isArray(stored.payload.shootDays)) {
        setCache(stored);
        const seasons = listAvailableSeasons(stored.payload.shootDays);
        if (stored.payload.activeSeasonLabel && seasons.includes(stored.payload.activeSeasonLabel)) {
          setSelectedSeason(stored.payload.activeSeasonLabel);
        } else if (seasons[0]) {
          setSelectedSeason(seasons[0]);
        }
      }
      setCacheLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Firebase Drive Auth (in-memory tokens only)
  useEffect(() => {
    const unsub = initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
      }
    );
    return unsub;
  }, []);

  const maybeNotifyNewDays = useCallback((added: ShootDayRecord[]) => {
    if (
      added.length === 0 ||
      !configRef.current.notificationsEnabled ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    ) {
      return;
    }
    const first = added[0];
    const firstLabel =
      first.draft.dayDetails.trim() || first.draft.shootDate.trim() || getRecordSeasonLabel(first);
    const title =
      added.length === 1 ? 'New shoot day added' : `${added.length} new shoot days added`;
    const body =
      added.length === 1
        ? `${firstLabel} (${getRecordSeasonLabel(first)})`
        : `Latest: ${firstLabel} (${getRecordSeasonLabel(first)})`;
    try {
      new Notification(title, {
        body,
        icon: '../pwa-192x192.png',
      });
    } catch {
      // Ignore notification restrictions in browsers requiring service worker showNotification
    }
  }, []);

  const fetchSharedFile = useCallback(
    async (options?: {
      tokenOverride?: string;
      fileIdOverride?: string;
      force?: boolean;
    }) => {
      const token = options?.tokenOverride ?? tokenRef.current;
      const fileId = options?.fileIdOverride ?? configRef.current.fileId;
      if (!token || !fileId) return;

      const now = Date.now();
      if (!options?.force && now - lastCheckAttemptRef.current < CHECK_THROTTLE_MS) {
        return;
      }
      lastCheckAttemptRef.current = now;

      setErrorMsg(null);
      setIsRefreshing(true);
      try {
        const [meta, payload] = await Promise.all([
          getDriveFileMeta(token, fileId),
          downloadGameBookDriveBackup(token, fileId),
        ]);

        const prevCache = cacheRef.current;
        const hasBaselineForFile =
          Boolean(prevCache) && prevCache?.fileId === fileId;
        const addedDays = hasBaselineForFile
          ? findNewlyAddedDays(prevCache!.knownDayIds, payload.shootDays)
          : [];

        const nextCache: ViewerCacheRecord = {
          fileId,
          fileName: meta.name || 'gamebook-backup.json',
          modifiedTime: meta.modifiedTime,
          lastCheckedAt: new Date().toISOString(),
          knownDayIds: payload.shootDays.map((d) => d.id),
          payload,
        };

        setCache(nextCache);
        void idbSet(STORAGE_KEYS.VIEWER_CACHE, nextCache);

        const seasons = listAvailableSeasons(payload.shootDays);
        setSelectedSeason((prev) => {
          if (prev && seasons.includes(prev)) return prev;
          if (payload.activeSeasonLabel && seasons.includes(payload.activeSeasonLabel)) {
            return payload.activeSeasonLabel;
          }
          return seasons[0] ?? '';
        });

        // Alert strictly on newly added shoot days (never edits or season-data changes)
        if (addedDays.length > 0) {
          setNewDaysAlert(addedDays);
          maybeNotifyNewDays(addedDays);
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setDriveUser(null);
          setDriveToken(null);
        }
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not read the shared Google Drive file.'
        );
      } finally {
        setIsRefreshing(false);
      }
    },
    [maybeNotifyNewDays]
  );

  // Check on open when token + fileId are ready
  useEffect(() => {
    if (!cacheLoaded || !driveToken || !config.fileId) return;
    void fetchSharedFile({ force: true });
  }, [cacheLoaded, config.fileId, driveToken, fetchSharedFile]);

  // Check when app returns to foreground + gentle 10-minute polling while open
  useEffect(() => {
    if (!driveToken || !config.fileId) return;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchSharedFile();
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchSharedFile();
      }
    }, FOREGROUND_POLL_MS);

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(interval);
    };
  }, [config.fileId, driveToken, fetchSharedFile]);

  const parsedInputFileId = useMemo(() => parseGoogleDriveFileId(linkInput), [linkInput]);

  const handleConnect = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);

    const targetId = parseGoogleDriveFileId(linkInput);
    if (!targetId) {
      setErrorMsg('Please paste a valid Google Drive file share link or file ID.');
      return;
    }

    const nextConfig: ViewerConfig = {
      ...config,
      rawLink: linkInput.trim(),
      fileId: targetId,
    };
    setConfig(nextConfig);
    saveViewerConfig(nextConfig);

    if (driveToken) {
      setEditingLink(false);
      await fetchSharedFile({ fileIdOverride: targetId, force: true });
      return;
    }

    setIsSigningIn(true);
    try {
      const { user, accessToken } = await signInForGoogleDrive();
      setDriveUser(user);
      setDriveToken(accessToken);
      setEditingLink(false);
      await fetchSharedFile({
        tokenOverride: accessToken,
        fileIdOverride: targetId,
        force: true,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.';
      setErrorMsg(
        /popup|closed/i.test(msg)
          ? 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
          : msg
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleReconnect = async () => {
    setErrorMsg(null);
    setIsSigningIn(true);
    try {
      const { user, accessToken } = await signInForGoogleDrive();
      setDriveUser(user);
      setDriveToken(accessToken);
      await fetchSharedFile({ tokenOverride: accessToken, force: true });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.';
      setErrorMsg(
        /popup|closed/i.test(msg)
          ? 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
          : msg
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setDriveToken(null);
    setErrorMsg(null);
  };

  const handleClearCacheAndChangeFile = async () => {
    await idbDelete(STORAGE_KEYS.VIEWER_CACHE);
    setCache(null);
    setNewDaysAlert([]);
    setSelectedSeason('');
    setEditingLink(true);
    setActiveTab('overview');
  };

  const handleToggleNotifications = async (enabled: boolean) => {
    if (!enabled) {
      const next = { ...config, notificationsEnabled: false };
      setConfig(next);
      saveViewerConfig(next);
      return;
    }
    if (typeof Notification === 'undefined') {
      setErrorMsg('Browser notifications are not supported on this device.');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      setErrorMsg('Notification permission was declined. You will still see in-app alerts.');
      return;
    }
    const next = { ...config, notificationsEnabled: true };
    setConfig(next);
    saveViewerConfig(next);
  };

  const handleCopyShareLink = async () => {
    const url = config.rawLink || (config.fileId ? buildGoogleDriveShareUrl(config.fileId) : '');
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  // Derived collections from cached Drive payload
  const allDays = useMemo(() => cache?.payload.shootDays ?? [], [cache]);
  const releasedBySeason = useMemo(
    () => cache?.payload.releasedBySeason ?? {},
    [cache]
  );
  const regularGunsBySeason = useMemo(
    () => cache?.payload.regularGunsBySeason ?? {},
    [cache]
  );

  const seasons = useMemo(() => listAvailableSeasons(allDays), [allDays]);
  const activeSeason =
    selectedSeason && seasons.includes(selectedSeason) ? selectedSeason : (seasons[0] ?? '');
  const activeSeasonIndex = seasons.indexOf(activeSeason);

  const seasonDaysChrono = useMemo(
    () =>
      sortShootDaysChronologically(
        allDays.filter((d) => getRecordSeasonLabel(d) === activeSeason)
      ),
    [allDays, activeSeason]
  );

  const activeReleased = useMemo(
    () => releasedBySeason[activeSeason] ?? [],
    [releasedBySeason, activeSeason]
  );
  const activeRegularGuns = useMemo(
    () => regularGunsBySeason[activeSeason] ?? [],
    [regularGunsBySeason, activeSeason]
  );

  const seasonReport = useMemo(
    () => buildSeasonSummary(seasonDaysChrono, activeSeason, activeReleased),
    [seasonDaysChrono, activeSeason, activeReleased]
  );

  const filteredDays = useMemo(() => {
    const q = daySearch.trim().toLowerCase();
    const list = newestFirst ? [...seasonDaysChrono].reverse() : seasonDaysChrono;
    if (!q) return list;
    return list.filter((rec) => {
      const hay = [
        rec.draft.shootDate,
        rec.draft.dayDetails,
        rec.draft.dayNotes,
        rec.draft.gunsListRaw,
        ...rec.draft.quarryItems.map((qi) => `${qi.name} ${qi.note}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [daySearch, newestFirst, seasonDaysChrono]);

  const seasonSummariesList = useMemo(
    () =>
      seasons.map((label) => {
        const days = sortShootDaysChronologically(
          allDays.filter((d) => getRecordSeasonLabel(d) === label)
        );
        return buildSeasonSummary(days, label, releasedBySeason[label] ?? []);
      }),
    [allDays, releasedBySeason, seasons]
  );

  const cycleSeason = (dir: 'prev' | 'next') => {
    if (seasons.length <= 1) return;
    const nextIdx =
      dir === 'prev'
        ? Math.min(seasons.length - 1, activeSeasonIndex + 1)
        : Math.max(0, activeSeasonIndex - 1);
    if (seasons[nextIdx]) setSelectedSeason(seasons[nextIdx]);
  };

  const hasData = Boolean(cache);
  const showConnectScreen = cacheLoaded && (!hasData || editingLink);
  const lastCheckedRelative = formatSyncTimeAgo(cache?.lastCheckedAt);
  const hasReleased = seasonReport.totalReleased !== null;
  const navItems: Array<{ id: ViewerTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="h-4 w-4" aria-hidden="true" /> },
    { id: 'days', label: 'Shoot Days', icon: <Calendar className="h-4 w-4" aria-hidden="true" /> },
    { id: 'seasons', label: 'Seasons', icon: <Layers className="h-4 w-4" aria-hidden="true" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" aria-hidden="true" /> },
  ];

  // Wait briefly for IndexedDB hydration before flashing connect screen
  if (!cacheLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-100 text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading GameBook Viewer" />
      </div>
    );
  }

  // First-time Connect / Change Share Link screen
  if (showConnectScreen) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-100 px-4 py-10 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <div className="w-full max-w-md space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-3">
            <img
              src="../favicon-pheasant.png"
              alt=""
              referrerPolicy="no-referrer"
              className="h-9 w-9 object-contain dark:hidden"
            />
            <img
              src={darkModeCircleIcon}
              alt=""
              referrerPolicy="no-referrer"
              className="hidden h-9 w-9 object-contain dark:block"
            />
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
                GameBook Viewer
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Read-only shoot day & season stats viewer
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
            Paste the shared Google Drive link for your GameBook backup file and sign in with
            Google to view saved shoot days, past seasons, and season totals.
          </p>

          <form onSubmit={(e) => void handleConnect(e)} className="space-y-4">
            <div>
              <label
                htmlFor="viewer-drive-link"
                className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Google Drive share link
              </label>
              <input
                id="viewer-drive-link"
                type="text"
                value={linkInput}
                onChange={(e) => {
                  setLinkInput(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="https://drive.google.com/file/d/..."
                autoComplete="off"
                className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500"
              />
              {linkInput.trim().length > 0 && (
                <p
                  className={`mt-1.5 text-xs ${
                    parsedInputFileId
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {parsedInputFileId
                    ? `Link recognized (ID: ${parsedInputFileId.slice(0, 10)}…)`
                    : 'Paste a full Google Drive file link or file ID.'}
                </p>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={!parsedInputFileId || isSigningIn || isRefreshing}
              className="flex min-h-[44px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#747775] bg-white px-4 py-2.5 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-500 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              {isSigningIn || isRefreshing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>
                {isSigningIn
                  ? 'Connecting…'
                  : isRefreshing
                    ? 'Loading gamebook…'
                    : driveToken
                      ? 'Open Shared Gamebook'
                      : 'Sign in with Google'}
              </span>
            </button>

            {editingLink && hasData && (
              <button
                type="button"
                onClick={() => {
                  setLinkInput(config.rawLink);
                  setEditingLink(false);
                }}
                className="min-h-[40px] w-full rounded-xl text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                Cancel
              </button>
            )}
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-4 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
            <span>Link is remembered on this device.</span>
            <a
              href="../"
              className="inline-flex items-center gap-1 font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
            >
              Open GameBook App
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 pb-20 text-zinc-900 transition-colors lg:pb-12 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:h-16">
          {/* Zone 1: Brand Title */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="inline-flex shrink-0 items-center gap-2 text-lg font-semibold tracking-tight text-zinc-900 whitespace-nowrap dark:text-zinc-100"
          >
            <img
              src="../favicon-pheasant.png"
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
            <span>GameBook Viewer</span>
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Viewer sections"
            className="hidden items-center gap-6 text-sm font-medium text-zinc-600 lg:flex dark:text-zinc-400"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`shrink-0 whitespace-nowrap transition-colors hover:text-zinc-900 dark:hover:text-zinc-100 ${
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

          {/* Zone 3: Single primary action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              disabled={isRefreshing || isSigningIn}
              onClick={() =>
                void (driveToken
                  ? fetchSharedFile({ force: true })
                  : handleReconnect())
              }
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 disabled:opacity-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{driveToken ? 'Refresh' : 'Reconnect'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6 lg:pt-6">
        {/* New shoot days alert banner (strictly for newly added day IDs) */}
        {newDaysAlert.length > 0 && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950 dark:border-blue-900/60 dark:bg-blue-950/50 dark:text-blue-100"
          >
            <div className="min-w-0 flex-1">
              <span className="font-semibold">
                {newDaysAlert.length === 1
                  ? '1 new shoot day added'
                  : `${newDaysAlert.length} new shoot days added`}
              </span>
              <span className="ml-2 text-blue-800 dark:text-blue-300">
                {newDaysAlert[0].draft.dayDetails.trim() ||
                  newDaysAlert[0].draft.shootDate.trim() ||
                  getRecordSeasonLabel(newDaysAlert[0])}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = newDaysAlert[0];
                  setNewDaysAlert([]);
                  setSelectedSeason(getRecordSeasonLabel(target));
                  if (newDaysAlert.length === 1) {
                    setSelectedDay(target);
                  } else {
                    setActiveTab('days');
                  }
                }}
                className="min-h-[34px] rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                View
              </button>
              <button
                type="button"
                onClick={() => setNewDaysAlert([])}
                aria-label="Dismiss new shoot day alert"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/60"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Reconnect banner when viewing cached data without an active OAuth session */}
        {!driveToken && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <span className="min-w-0 flex-1">
              Showing cached gamebook
              {lastCheckedRelative ? ` (checked ${lastCheckedRelative})` : ''}. Sign in with
              Google to check for new shoot days.
            </span>
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleReconnect()}
              className="inline-flex min-h-[34px] shrink-0 items-center rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {isSigningIn ? 'Connecting…' : 'Sign in'}
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Season switcher toolbar (for Overview & Shoot Days) */}
        {(activeTab === 'overview' || activeTab === 'days') && seasons.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                disabled={activeSeasonIndex >= seasons.length - 1}
                onClick={() => cycleSeason('prev')}
                aria-label="Previous season"
                className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-35 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <select
                value={activeSeason}
                onChange={(e) => setSelectedSeason(e.target.value)}
                aria-label="Select season"
                className="min-h-[40px] max-w-[260px] truncate rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-semibold text-zinc-900 focus:border-blue-700 focus:outline-none sm:max-w-sm dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {seasons.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={activeSeasonIndex <= 0}
                onClick={() => cycleSeason('next')}
                aria-label="Next season"
                className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-35 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="text-xs text-zinc-500 dark:text-zinc-400">
              <span>{seasonReport.daysCount} {seasonReport.daysCount === 1 ? 'day' : 'days'}</span>
              {lastCheckedRelative && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span>Checked {lastCheckedRelative}</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {allDays.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-14 text-center dark:border-zinc-700 dark:bg-zinc-900">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  No shoot days saved yet
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
                  Once shoot days are logged and synced to this Google Drive file, they will appear
                  here automatically when you open or refresh the viewer.
                </p>
              </div>
            ) : (
              <>
                {/* 4-column KPI strip */}
                <div className="grid grid-cols-2 divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="p-5">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Shoot Days</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {seasonReport.daysCount}
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Season Bag</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {seasonReport.totalBag}
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      Total Shots ({seasonReport.countedDaysCount}d)
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {seasonReport.countedDaysCount > 0 ? seasonReport.totalShotsCounted : '—'}
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">Overall Average</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {seasonReport.seasonRatioLabel ?? '—'}
                    </div>
                  </div>
                </div>

                {hasReleased && (
                  <div className="grid grid-cols-2 divide-x divide-blue-200 overflow-hidden rounded-2xl border border-blue-200 bg-blue-50/70 dark:divide-blue-900/60 dark:border-blue-900/60 dark:bg-blue-950/40">
                    <div className="p-5">
                      <div className="text-xs text-blue-800 dark:text-blue-300">
                        Birds Released
                      </div>
                      <div className="mt-1 font-mono text-2xl font-bold text-blue-950 tabular-nums dark:text-blue-100">
                        {seasonReport.totalReleased}
                      </div>
                    </div>
                    <div className="p-5">
                      <div className="text-xs text-blue-800 dark:text-blue-300">
                        Overall Return
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-2">
                        <span className="font-mono text-2xl font-bold text-blue-950 tabular-nums dark:text-blue-100">
                          {formatReturnPercent(seasonReport.overallReturnPercent) ?? '—'}
                        </span>
                        <span className="font-mono text-xs text-blue-800 tabular-nums dark:text-blue-300">
                          ({seasonReport.totalBag} / {seasonReport.totalReleased})
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                  {/* Quarry Totals */}
                  <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
                    <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      Quarry Totals
                    </h2>
                    {seasonReport.quarryTotals.length === 0 ? (
                      <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                        No quarry quantities recorded yet for this season.
                      </p>
                    ) : (
                      <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                            <tr>
                              <th className="px-4 py-2.5">Quarry</th>
                              <th className="px-4 py-2.5 text-right">Days</th>
                              <th className="px-4 py-2.5 text-right">Shot</th>
                              {hasReleased && (
                                <>
                                  <th className="px-4 py-2.5 text-right">Rel.</th>
                                  <th className="px-4 py-2.5 text-right">Return</th>
                                </>
                              )}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                            {seasonReport.quarryTotals.map((q) => (
                              <tr key={q.name}>
                                <td className="px-4 py-2.5 font-medium text-zinc-900 dark:text-zinc-100">
                                  {q.name}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                                  {q.daysRecorded}
                                </td>
                                <td className="px-4 py-2.5 text-right font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                                  {q.total}
                                </td>
                                {hasReleased && (
                                  <>
                                    <td className="px-4 py-2.5 text-right font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                                      {q.released !== null ? q.released : '—'}
                                    </td>
                                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-blue-800 tabular-nums dark:text-blue-400">
                                      {formatReturnPercent(q.returnPercent) ?? '—'}
                                    </td>
                                  </>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Bag Trend + Regular Guns */}
                  <div className="space-y-5">
                    {seasonReport.days.length >= 4 && (
                      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          Daily Bag Trend
                        </h2>
                        <div className="mt-3">
                          <SeasonBagChart days={seasonReport.days} />
                        </div>
                      </section>
                    )}

                    {/* Latest 3 days quick preview */}
                    <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          Recent Shoot Days
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('days')}
                          className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap dark:text-blue-400"
                        >
                          View all
                        </button>
                      </div>
                      <div className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
                        {[...seasonDaysChrono]
                          .reverse()
                          .slice(0, 4)
                          .map((rec) => {
                            const metrics = computeBagMetrics(
                              rec.draft.quarryItems,
                              rec.draft.shotCount,
                              true
                            );
                            return (
                              <button
                                key={rec.id}
                                type="button"
                                onClick={() => setSelectedDay(rec)}
                                className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                    {rec.draft.dayDetails.trim() ||
                                      rec.draft.shootDate.trim() ||
                                      rec.updatedAt}
                                  </div>
                                  <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                                    {rec.draft.shootDate.trim() || rec.updatedAt}
                                  </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-2 font-mono text-sm font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                                  <span>{metrics.totalBag}</span>
                                  <ChevronRight
                                    className="h-4 w-4 text-zinc-400"
                                    aria-hidden="true"
                                  />
                                </div>
                              </button>
                            );
                          })}
                      </div>
                    </section>

                    {activeRegularGuns.length > 0 && (
                      <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          Regular Guns ({activeRegularGuns.length})
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                          {activeRegularGuns.join(' · ')}
                        </p>
                      </section>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* SHOOT DAYS TAB */}
        {activeTab === 'days' && (
          <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative min-w-0 flex-1 sm:max-w-sm">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={daySearch}
                  onChange={(e) => setDaySearch(e.target.value)}
                  placeholder="Search date, quarry, notes, or guns"
                  aria-label="Search shoot days"
                  className="min-h-[42px] w-full rounded-xl border border-zinc-300 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>
              <button
                type="button"
                onClick={() => setNewestFirst((v) => !v)}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                {newestFirst ? 'Newest first' : 'Oldest first'}
              </button>
            </div>

            {filteredDays.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No shoot days match your filter.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 overflow-hidden rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                {filteredDays.map((rec) => {
                  const metrics = computeBagMetrics(
                    rec.draft.quarryItems,
                    rec.draft.shotCount,
                    true
                  );
                  const gunsCount = parseGunsList(rec.draft.gunsListRaw).length;
                  const quarryText = metrics.visibleItems
                    .map((q) => `${q.name.trim()} ${q.numericQty}`)
                    .join(', ');
                  const dateText = rec.draft.shootDate.trim() || rec.updatedAt;

                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedDay(rec)}
                      className="flex min-h-[68px] w-full items-center gap-4 bg-white px-4 py-3.5 text-left transition-colors hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800/60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {dateText}
                          </span>
                          {rec.draft.dayDetails.trim() && (
                            <span className="text-xs text-zinc-500 dark:text-zinc-400">
                              {rec.draft.dayDetails.trim()}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            Bag {metrics.totalBag}
                          </span>
                          {metrics.numericShots !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                Shots {metrics.numericShots}
                                {metrics.shotAverageLabel ? ` (${metrics.shotAverageLabel})` : ''}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>
                            {gunsCount} {gunsCount === 1 ? 'gun' : 'guns'}
                          </span>
                        </div>
                        {quarryText && (
                          <div className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-500">
                            {quarryText}
                          </div>
                        )}
                      </div>
                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-zinc-400"
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SEASONS TAB */}
        {activeTab === 'seasons' && (
          <section className="space-y-4">
            <div>
              <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                All Saved Seasons ({seasonSummariesList.length})
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tap any season to view its full breakdown and shoot days.
              </p>
            </div>

            {seasonSummariesList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                No seasons found in the shared file yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {seasonSummariesList.map((rep) => {
                  const topQuarry = rep.quarryTotals
                    .slice(0, 3)
                    .map((q) => `${q.name} ${q.total}`)
                    .join(' · ');
                  return (
                    <button
                      key={rep.seasonLabel}
                      type="button"
                      onClick={() => {
                        setSelectedSeason(rep.seasonLabel);
                        setActiveTab('overview');
                      }}
                      className="flex flex-col items-stretch justify-between rounded-2xl border border-zinc-200 bg-white p-5 text-left transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800/60"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {rep.seasonLabel}
                        </h2>
                        <ChevronRight
                          className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-sm tabular-nums">
                        <div>
                          <span className="text-zinc-500 dark:text-zinc-400">Days </span>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {rep.daysCount}
                          </span>
                        </div>
                        <div>
                          <span className="text-zinc-500 dark:text-zinc-400">Bag </span>
                          <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {rep.totalBag}
                          </span>
                        </div>
                        {rep.seasonRatioLabel && (
                          <div>
                            <span className="text-zinc-500 dark:text-zinc-400">Avg </span>
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {rep.seasonRatioLabel}
                            </span>
                          </div>
                        )}
                        {rep.overallReturnPercent !== null && (
                          <div>
                            <span className="text-zinc-500 dark:text-zinc-400">Return </span>
                            <span className="font-semibold text-blue-700 dark:text-blue-400">
                              {formatReturnPercent(rep.overallReturnPercent)}
                            </span>
                          </div>
                        )}
                      </div>

                      {topQuarry && (
                        <div className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {topQuarry}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="mx-auto max-w-2xl space-y-5">
            <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Shared Google Drive File
              </h2>
              <div className="text-xs text-zinc-600 dark:text-zinc-300">
                <div className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {cache?.fileName || 'gamebook-backup.json'}
                </div>
                <div className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                  {allDays.length} saved {allDays.length === 1 ? 'day' : 'days'} · {seasons.length}{' '}
                  {seasons.length === 1 ? 'season' : 'seasons'}
                  {lastCheckedRelative ? ` · Checked ${lastCheckedRelative}` : ''}
                </div>
                {driveUser?.email && (
                  <div className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                    Signed in as {driveUser.email}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedLink ? 'Link Copied' : 'Copy Drive Link'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLinkInput(config.rawLink);
                    setEditingLink(true);
                  }}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  Change Link
                </button>
                {driveUser && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sign out
                  </button>
                )}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    <Bell className="h-4 w-4 text-zinc-600 dark:text-zinc-400" aria-hidden="true" />
                    New Day Alerts
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Checks automatically whenever you open or return to GameBook Viewer, and every
                    10 minutes while open. Alerts only fire when new shoot days are added — edited
                    days and season data changes update silently.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={config.notificationsEnabled}
                  onChange={(e) => void handleToggleNotifications(e.target.checked)}
                  aria-label="Enable browser notifications for new shoot days"
                  className="mt-1 h-4.5 w-4.5 shrink-0 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-800"
                />
              </div>
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Appearance
                </h2>
                <div
                  role="group"
                  aria-label="Theme mode"
                  className="inline-grid grid-cols-3 rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-700 dark:bg-zinc-800"
                >
                  {THEME_OPTIONS.map((opt) => {
                    const active = themeMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setThemeMode(opt.value)}
                        className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                            : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
              {pwaInstall.canShowInstallUI && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                  <div>
                    <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      Install GameBook Viewer
                    </span>
                    <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                      Add to your home screen for quick offline access.
                    </span>
                  </div>
                  <PWAInstallButton installState={pwaInstall} />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    GameBook App
                  </span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    Switch to the full editor to log days and print cards.
                  </span>
                </div>
                <a
                  href="../"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  Open Editor
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <div>
                  <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Clear Cached Snapshot
                  </span>
                  <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                    Removes the local copy on this device (does not affect Google Drive).
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleClearCacheAndChangeFile()}
                  className="inline-flex min-h-[40px] items-center rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
                >
                  Clear Cache
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile viewer sections"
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
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ViewerDayDetail record={selectedDay} onClose={() => setSelectedDay(null)} />
      <OfflineIndicator />
    </div>
  );
};

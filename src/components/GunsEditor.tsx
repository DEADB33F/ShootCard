import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Plus, Trash2, Users } from 'lucide-react';
import type { ShootDayDraft } from '../types/gamebook';

interface GunsEditorProps {
  draft: ShootDayDraft;
  parsedGuns: string[];
  knownGunNames: string[];
  regularGuns?: string[];
  previousDayGuns?: string[];
  onChange: (updater: (prev: ShootDayDraft) => ShootDayDraft) => void;
}

export const GunsEditor: React.FC<GunsEditorProps> = ({
  draft,
  parsedGuns,
  knownGunNames,
  regularGuns = [],
  previousDayGuns = [],
  onChange,
}) => {
  const [inputMode, setInputMode] = useState<'list' | 'bulk'>('list');
  const [quickName, setQuickName] = useState('');
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);
  const [dropdownPos, setDropdownPos] = useState<{ openAbove: boolean; maxHeight: number }>({
    openAbove: false,
    maxHeight: 224,
  });
  const blurTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);

  const currentGunSet = useMemo(
    () => new Set(parsedGuns.map((g) => g.trim().toLowerCase())),
    [parsedGuns]
  );

  const suggestions = useMemo(() => {
    const query = quickName.trim().toLowerCase();
    const available = knownGunNames.filter(
      (name) => !currentGunSet.has(name.trim().toLowerCase())
    );
    if (!query) {
      return available.slice(0, 8);
    }
    const startsWith: string[] = [];
    const includes: string[] = [];
    for (const name of available) {
      const lower = name.toLowerCase();
      if (lower.startsWith(query)) startsWith.push(name);
      else if (lower.includes(query)) includes.push(name);
    }
    return [...startsWith, ...includes].slice(0, 8);
  }, [knownGunNames, currentGunSet, quickName]);

  const updateDropdownPosition = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewportHeight = vv ? vv.height : window.innerHeight;
    const viewportTop = vv ? vv.offsetTop : 0;
    const headerEl = document.querySelector('header');
    const headerBottom = headerEl ? headerEl.getBoundingClientRect().bottom : 0;
    const topClearance = Math.max(viewportTop + 12, headerBottom + 8);
    const hasMobileTabBar = window.innerWidth < 1024 && !vv?.height ? true : window.innerWidth < 1024 && vv ? vv.height >= window.innerHeight - 100 : false;
    const bottomClearance = hasMobileTabBar ? 76 : 16;

    const spaceBelow = Math.max(0, viewportTop + viewportHeight - rect.bottom - bottomClearance);
    const spaceAbove = Math.max(0, rect.top - topClearance);
    const openAbove = spaceBelow < 200 && spaceAbove > spaceBelow;
    const available = openAbove ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(96, Math.min(240, Math.floor(available - 8)));

    setDropdownPos({ openAbove, maxHeight });
  }, []);

  useEffect(() => {
    if (!isSuggestionsOpen || suggestions.length === 0) return;
    updateDropdownPosition();
    const onScrollOrResize = () => updateDropdownPosition();
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', onScrollOrResize);
    vv?.addEventListener('scroll', onScrollOrResize);
    return () => {
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
      vv?.removeEventListener('resize', onScrollOrResize);
      vv?.removeEventListener('scroll', onScrollOrResize);
    };
  }, [isSuggestionsOpen, suggestions.length, updateDropdownPosition]);

  useEffect(() => {
    if (highlightedIdx < 0 || !listRef.current) return;
    const item = listRef.current.children[highlightedIdx] as HTMLElement | undefined;
    item?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIdx]);

  const handleAddRegulars = () => {
    if (regularGuns.length === 0) return;
    onChange((prev) => ({
      ...prev,
      gunsListRaw: regularGuns.join('\n'),
    }));
  };

  const handleCopyPrevious = () => {
    if (previousDayGuns.length === 0) return;
    onChange((prev) => ({
      ...prev,
      gunsListRaw: previousDayGuns.join('\n'),
    }));
  };

  const appendGunName = (rawName: string) => {
    const cleaned = rawName.trim();
    if (!cleaned) return;
    if (currentGunSet.has(cleaned.toLowerCase())) {
      setQuickName('');
      setHighlightedIdx(-1);
      return;
    }
    onChange((prev) => ({
      ...prev,
      gunsListRaw: prev.gunsListRaw.trim() ? `${prev.gunsListRaw.trim()}\n${cleaned}` : cleaned,
    }));
    setQuickName('');
    setHighlightedIdx(-1);
    inputRef.current?.focus();
  };

  const handleSubmitQuick = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuggestionsOpen && highlightedIdx >= 0 && suggestions[highlightedIdx]) {
      appendGunName(suggestions[highlightedIdx]);
      return;
    }
    appendGunName(quickName);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isSuggestionsOpen || suggestions.length === 0) {
      if (e.key === 'ArrowDown' && suggestions.length > 0) {
        setIsSuggestionsOpen(true);
        setHighlightedIdx(0);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Escape') {
      setIsSuggestionsOpen(false);
      setHighlightedIdx(-1);
    }
  };

  const handleRemoveGun = (nameToRemove: string) => {
    const nextNames = parsedGuns.filter((n) => n !== nameToRemove);
    onChange((prev) => ({
      ...prev,
      gunsListRaw: nextNames.join('\n'),
    }));
  };

  const count = parsedGuns.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Guns Present{' '}
            <span className="font-mono text-xs font-medium text-zinc-500 tabular-nums dark:text-zinc-400">
              ({count})
            </span>
          </h3>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-800">
          <button
            type="button"
            onClick={() => setInputMode('list')}
            className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              inputMode === 'list'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            One by One
          </button>
          <button
            type="button"
            onClick={() => setInputMode('bulk')}
            className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              inputMode === 'bulk'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Paste List
          </button>
        </div>
      </div>

      {/* Quick-Add Name Input with Autocomplete Dropdown */}
      <form onSubmit={handleSubmitQuick} className="relative flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={inputRef}
            type="text"
            value={quickName}
            role="combobox"
            aria-expanded={isSuggestionsOpen && suggestions.length > 0}
            aria-autocomplete="list"
            aria-controls="gun-autocomplete-list"
            onFocus={() => {
              if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
              updateDropdownPosition();
              setIsSuggestionsOpen(true);
            }}
            onBlur={() => {
              blurTimerRef.current = window.setTimeout(() => {
                setIsSuggestionsOpen(false);
                setHighlightedIdx(-1);
              }, 140);
            }}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              setQuickName(e.target.value);
              updateDropdownPosition();
              setIsSuggestionsOpen(true);
              setHighlightedIdx(-1);
            }}
            placeholder="Name..."
            aria-label="Add a gun name"
            className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />

          {isSuggestionsOpen && suggestions.length > 0 && (
            <ul
              ref={listRef}
              id="gun-autocomplete-list"
              role="listbox"
              style={{ maxHeight: `${dropdownPos.maxHeight}px` }}
              className={`absolute left-0 right-0 z-20 overflow-y-auto overscroll-contain rounded-xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900 ${
                dropdownPos.openAbove ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
              }`}
            >
              {suggestions.map((suggestion, idx) => {
                const active = idx === highlightedIdx;
                return (
                  <li key={suggestion} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        appendGunName(suggestion);
                      }}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      className={`flex min-h-[38px] w-full items-center justify-between px-3.5 py-1.5 text-left text-sm transition-colors ${
                        active
                          ? 'bg-blue-50 font-medium text-blue-900 dark:bg-blue-950/70 dark:text-blue-200'
                          : 'text-zinc-800 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span className="truncate">{suggestion}</span>
                      <span className="ml-2 shrink-0 text-[11px] text-zinc-400 dark:text-zinc-500">
                        Add
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add
        </button>
      </form>

      {inputMode === 'bulk' ? (
        <div>
          <textarea
            rows={12}
            value={draft.gunsListRaw}
            onChange={(e) => onChange((prev) => ({ ...prev, gunsListRaw: e.target.value }))}
            placeholder="One name per line (or comma-separated)..."
            aria-label="Paste guns list"
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Paste one name per line or separated by commas. Duplicates are ignored.
            </p>
            {parsedGuns.length === 0 && (regularGuns.length > 0 || previousDayGuns.length > 0) && (
              <div className="flex flex-wrap items-center gap-2">
                {regularGuns.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAddRegulars}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 whitespace-nowrap dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950"
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Add regulars ({regularGuns.length})
                  </button>
                )}
                {previousDayGuns.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyPrevious}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy previous ({previousDayGuns.length})
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="max-h-[420px] divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
          {parsedGuns.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No guns added yet.
              </p>
              {(regularGuns.length > 0 || previousDayGuns.length > 0) && (
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {regularGuns.length > 0 && (
                    <button
                      type="button"
                      onClick={handleAddRegulars}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 transition-colors hover:bg-blue-100 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-950"
                    >
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Add regulars ({regularGuns.length})
                    </button>
                  )}
                  {previousDayGuns.length > 0 && (
                    <button
                      type="button"
                      onClick={handleCopyPrevious}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy previous ({previousDayGuns.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            parsedGuns.map((name, idx) => (
              <div
                key={`${idx}-${name}`}
                className="flex min-h-[44px] items-center justify-between gap-3 px-3.5 py-1.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="w-6 font-mono text-xs text-zinc-400 tabular-nums dark:text-zinc-500">
                    {idx + 1}.
                  </span>
                  <span className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveGun(name)}
                  aria-label={`Remove ${name}`}
                  className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-50 hover:text-red-700 dark:text-zinc-500 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {parsedGuns.length > 0 && (
        <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            {count} {count === 1 ? 'gun' : 'guns'} recorded for this day
          </span>
          <button
            type="button"
            onClick={() => onChange((prev) => ({ ...prev, gunsListRaw: '' }))}
            className="font-medium text-zinc-500 hover:text-red-700 dark:text-zinc-400 dark:hover:text-red-300"
          >
            Clear list
          </button>
        </div>
      )}
    </div>
  );
};

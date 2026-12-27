import React, { useMemo, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ShootDayDraft } from '../types/gamebook';

interface GunsEditorProps {
  draft: ShootDayDraft;
  parsedGuns: string[];
  knownGunNames: string[];
  onChange: (updater: (prev: ShootDayDraft) => ShootDayDraft) => void;
}

export const GunsEditor: React.FC<GunsEditorProps> = ({
  draft,
  parsedGuns,
  knownGunNames,
  onChange,
}) => {
  const [inputMode, setInputMode] = useState<'list' | 'bulk'>('list');
  const [quickName, setQuickName] = useState('');
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);
  const blurTimerRef = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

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
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {knownGunNames.length > 0
              ? 'Autocomplete suggests guns from previous shoot days.'
              : 'Enter names one at a time or paste a list.'}
          </p>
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
              setIsSuggestionsOpen(true);
              setHighlightedIdx(-1);
            }}
            placeholder="Type a gun's name..."
            aria-label="Add a gun name"
            className="min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-blue-500 dark:focus:ring-blue-500/20"
          />

          {isSuggestionsOpen && suggestions.length > 0 && (
            <ul
              id="gun-autocomplete-list"
              role="listbox"
              className="absolute left-0 right-0 top-full z-20 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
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
          <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            Paste one name per line or separated by commas. Duplicate names are ignored automatically.
          </p>
        </div>
      ) : (
        <div className="max-h-[420px] divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950/60">
          {parsedGuns.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No guns added yet. Start typing above or switch to Paste List.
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

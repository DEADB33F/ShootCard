import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CardDraft } from '../types/card';

interface NamesEditorProps {
  draft: CardDraft;
  parsedNames: string[];
  onChange: (updater: (prev: CardDraft) => CardDraft) => void;
}

export const NamesEditor: React.FC<NamesEditorProps> = ({
  draft,
  parsedNames,
  onChange,
}) => {
  const [inputMode, setInputMode] = useState<'bulk' | 'list'>('bulk');
  const [quickName, setQuickName] = useState('');

  const handleAddQuickName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickName.trim();
    if (!cleaned) return;
    onChange((prev) => ({
      ...prev,
      namesRaw: prev.namesRaw.trim() ? `${prev.namesRaw.trim()}\n${cleaned}` : cleaned,
    }));
    setQuickName('');
  };

  const handleRemoveName = (nameToRemove: string) => {
    const nextNames = parsedNames.filter((n) => n !== nameToRemove);
    onChange((prev) => ({
      ...prev,
      namesRaw: nextNames.join('\n'),
    }));
  };

  const count = parsedNames.length;
  const countNotice =
    count === 0
      ? 'Add names to generate cards'
      : `${count} guns`;

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="right-header" className="block text-xs font-semibold text-zinc-700">
          Page Header
        </label>
        <input
          id="right-header"
          type="text"
          value={draft.rightHeader}
          onChange={(e) => onChange((prev) => ({ ...prev, rightHeader: e.target.value }))}
          placeholder="Guns & Guests"
          className="mt-1.5 min-h-[44px] w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
        />
      </div>

      <div className="border-t border-zinc-200 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">
              Guns List<span className="font-mono text-zinc-500 tabular-nums">({count})</span>
            </h3>
            <p className="text-xs text-zinc-500">{countNotice}</p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => setInputMode('bulk')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'bulk'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Paste / Text
            </button>
            <button
              type="button"
              onClick={() => setInputMode('list')}
              className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                inputMode === 'list'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Tap List
            </button>
          </div>
        </div>

        {/* Quick-Add Name Bar */}
        <form onSubmit={handleAddQuickName} className="mt-3 flex gap-2">
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder="Add a person's name..."
            aria-label="Add a person's name"
            className="min-h-[44px] flex-1 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </form>

        {inputMode === 'bulk' ? (
          <div className="mt-3">
            <textarea
              rows={9}
              value={draft.namesRaw}
              onChange={(e) => onChange((prev) => ({ ...prev, namesRaw: e.target.value }))}
              placeholder="One name per line (or comma-separated)..."
              aria-label="Guns list"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
            <p className="mt-1.5 text-xs text-zinc-500">
              Each person receives a copy with their own name at the top and all others randomized below.
            </p>
          </div>
        ) : (
          <div className="mt-3 max-h-[300px] divide-y divide-zinc-200 overflow-y-auto rounded-xl border border-zinc-200 bg-white">
            {parsedNames.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-500">
                No gun names entered yet.
              </div>
            ) : (
              parsedNames.map((name, idx) => (
                <div
                  key={`${idx}-${name}`}
                  className="flex min-h-[48px] items-center justify-between gap-3 px-3.5 py-2"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-6 font-mono text-xs text-zinc-400 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span className="truncate text-sm font-medium text-zinc-900">{name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveName(name)}
                    aria-label={`Remove ${name}`}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-zinc-400 hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <div className="border-t border-zinc-200 pt-4">
        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4">
          <div>
            <span className="block text-sm font-medium text-zinc-900">
              Emphasize Cardholder’s Name
            </span>
            <span className="block text-xs text-zinc-500">
              Bold the top recipient name above a hairline divider
            </span>
          </div>
          <input
            type="checkbox"
            checked={draft.highlightTopName}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, highlightTopName: e.target.checked }))
            }
            className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
          />
        </label>
      </div>
    </div>
  );
};

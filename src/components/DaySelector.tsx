import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ShootDayRecord } from '../types/gamebook';

interface DaySelectorProps {
  seasonDays: ShootDayRecord[];
  editingDayId: string | null;
  onSelectDay: (id: string) => void;
  onAfterChange?: () => void;
  className?: string;
}

export const DaySelector: React.FC<DaySelectorProps> = ({
  seasonDays,
  editingDayId,
  onSelectDay,
  onAfterChange,
  className = '',
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [dropdownOpen]);

  const currentIdx = editingDayId
    ? seasonDays.findIndex((day) => day.id === editingDayId)
    : -1;
  const isEditingInSeason = currentIdx >= 0;
  const activeDay = isEditingInSeason ? seasonDays[currentIdx] : null;

  const handlePrevDay = () => {
    if (seasonDays.length === 0) return;
    if (currentIdx === -1) {
      onSelectDay(seasonDays[seasonDays.length - 1].id);
    } else if (currentIdx > 0) {
      onSelectDay(seasonDays[currentIdx - 1].id);
    }
    setDropdownOpen(false);
    onAfterChange?.();
  };

  const handleNextDay = () => {
    if (seasonDays.length === 0) return;
    if (currentIdx === -1) {
      onSelectDay(seasonDays[0].id);
    } else if (currentIdx < seasonDays.length - 1) {
      onSelectDay(seasonDays[currentIdx + 1].id);
    }
    setDropdownOpen(false);
    onAfterChange?.();
  };

  const handlePickDay = (id: string) => {
    setDropdownOpen(false);
    onSelectDay(id);
    onAfterChange?.();
  };

  const activeLabel =
    seasonDays.length === 0
      ? 'No saved days'
      : isEditingInSeason && activeDay
        ? `${currentIdx + 1}/${seasonDays.length} · ${
            activeDay.draft.shootDate.trim() || activeDay.updatedAt
          }${activeDay.draft.dayDetails.trim() ? ` — ${activeDay.draft.dayDetails.trim()}` : ''}`
        : `New day · #${seasonDays.length+1}`;

  return (
    <div className={`flex w-full min-w-0 items-center gap-1.5 ${className}`}>
      <button
        type="button"
        disabled={seasonDays.length === 0 || (isEditingInSeason && currentIdx === 0)}
        onClick={handlePrevDay}
        aria-label="Previous saved day"
        title="Previous saved day"
        className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>

      <div ref={pickerRef} className="relative flex min-w-0 flex-1 items-center">
        <div
          aria-label="Selected shoot day"
          className={`flex min-h-[38px] w-full min-w-0 items-center justify-center rounded-lg border border-zinc-300 bg-white py-1.5 text-center text-sm dark:border-zinc-700 dark:bg-zinc-950 ${
            seasonDays.length > 0 ? 'pl-8 pr-8' : 'px-3'
          }`}
        >
          <span
            className={`truncate tabular-nums ${
              isEditingInSeason
                ? 'font-semibold text-zinc-900 dark:text-zinc-100'
                : 'font-medium text-zinc-500 dark:text-zinc-400'
            }`}
          >
            {activeLabel}
          </span>
        </div>

        {seasonDays.length > 0 && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setDropdownOpen((open) => !open)}
            aria-label="Show all saved shoot days"
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            title="Switch shoot day"
            className="absolute right-1 flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}

        {dropdownOpen && seasonDays.length > 0 && (
          <div
            role="listbox"
            aria-label="Saved shoot days"
            className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 bg-white py-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
          >
            {seasonDays.map((day, idx) => {
              const isActive = day.id === editingDayId;
              const dateText = day.draft.shootDate.trim() || day.updatedAt;
              const detailsText = day.draft.dayDetails.trim();
              return (
                <button
                  key={day.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handlePickDay(day.id)}
                  className={`flex min-h-[40px] w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-sm transition-colors ${
                    isActive
                      ? 'bg-blue-50 font-semibold text-blue-900 dark:bg-blue-950/60 dark:text-blue-200'
                      : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span className="truncate tabular-nums">
                    #{idx + 1} · {dateText}
                    {detailsText ? ` — ${detailsText}` : ''}
                  </span>
                  {isActive && (
                    <Check
                      className="h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={
          seasonDays.length === 0 ||
          (isEditingInSeason && currentIdx === seasonDays.length - 1)
        }
        onClick={handleNextDay}
        aria-label="Next saved day"
        title="Next saved day"
        className="flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
};

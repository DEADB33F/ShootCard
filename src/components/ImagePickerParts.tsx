import React, { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { WatermarkTone } from '../types/gamebook';
import { compressWatermarkImage } from '../utils/gamebookLogic';
import { idbSet, loadWithMigration, STORAGE_KEYS } from '../utils/storage';

export const TONE_OPTIONS: Array<{ value: WatermarkTone; label: string }> = [
  { value: 'color', label: 'Colour' },
  { value: 'bw', label: 'B&W' },
  { value: 'sepia', label: 'Sepia' },
];

export interface WatermarkPreset {
  id: string;
  label: string;
  src: string;
}

export interface CustomWatermarkItem {
  id: string;
  name: string;
  dataUrl: string;
}

export const WATERMARK_PRESETS: WatermarkPreset[] = [
  { id: 'pheasant-standing', label: 'Standing Pheasant', src: './watermarks/pheasant-standing.png' },
  { id: 'pheasant-flying', label: 'Flying Pheasant', src: './watermarks/pheasant-flying.png' },
  { id: 'partridge-pair', label: 'Partridge Pair', src: './watermarks/partridge-pair.png' },
  { id: 'woodcock', label: 'Woodcock', src: './watermarks/woodcock.png' },
  { id: 'mallard-pair', label: 'Mallard Pair', src: './watermarks/mallard-pair.png' },
  { id: 'labrador-retrieve', label: 'Labrador', src: './watermarks/labrador-retrieve.png' },
  { id: 'springer-spaniel', label: 'Springer Spaniel', src: './watermarks/springer-spaniel.png' },
  { id: 'crossed-shotguns', label: 'Crossed Shotguns', src: './watermarks/crossed-shotguns.png' },
  { id: 'shoot-scene', label: 'Driven Shoot', src: './watermarks/shoot-scene.png' },
];

const CUSTOM_LIBRARY_SYNC_EVENT = 'gamebook:custom-images-updated';

export function sanitizeCustomWatermarks(input: unknown): CustomWatermarkItem[] {
  if (!Array.isArray(input)) return [];
  return input.filter(
    (item): item is CustomWatermarkItem =>
      Boolean(item) &&
      typeof (item as CustomWatermarkItem).id === 'string' &&
      typeof (item as CustomWatermarkItem).dataUrl === 'string' &&
      (item as CustomWatermarkItem).dataUrl.length > 0
  );
}

export function loadCustomWatermarks(): CustomWatermarkItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_WATERMARKS);
    if (!raw) return [];
    return sanitizeCustomWatermarks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function useCustomImageLibrary() {
  const [customImages, setCustomImages] = useState<CustomWatermarkItem[]>(loadCustomWatermarks);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const migratedImages = await loadWithMigration<CustomWatermarkItem[]>(
        STORAGE_KEYS.CUSTOM_WATERMARKS
      );
      if (!active) return;
      if (migratedImages !== undefined) {
        setCustomImages(sanitizeCustomWatermarks(migratedImages));
      }
    })();

    const handleSync = (event: Event) => {
      const detail = (event as CustomEvent<CustomWatermarkItem[]>).detail;
      if (Array.isArray(detail)) {
        setCustomImages(sanitizeCustomWatermarks(detail));
      }
    };
    window.addEventListener(CUSTOM_LIBRARY_SYNC_EVENT, handleSync);

    return () => {
      active = false;
      window.removeEventListener(CUSTOM_LIBRARY_SYNC_EVENT, handleSync);
    };
  }, []);

  const persistCustomImages = async (nextItems: CustomWatermarkItem[]): Promise<boolean> => {
    const saved = await idbSet(STORAGE_KEYS.CUSTOM_WATERMARKS, nextItems);
    if (saved) {
      setCustomImages(nextItems);
      window.dispatchEvent(
        new CustomEvent<CustomWatermarkItem[]>(CUSTOM_LIBRARY_SYNC_EVENT, {
          detail: nextItems,
        })
      );
      return true;
    }
    setUploadError('Could not save image to device storage. Check available space and try again.');
    return false;
  };

  const addImageFromFile = async (file: File): Promise<string | null> => {
    setUploadError(null);
    try {
      const dataUrl = await compressWatermarkImage(file);
      const alreadyExists = customImages.some((item) => item.dataUrl === dataUrl);
      if (!alreadyExists) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').trim() || 'Custom image';
        const nextItem: CustomWatermarkItem = {
          id: `custom-${Date.now()}`,
          name: cleanName,
          dataUrl,
        };
        const saved = await persistCustomImages([nextItem, ...customImages]);
        if (!saved) return null;
      }
      return dataUrl;
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process image file.');
      return null;
    }
  };

  const deleteCustomImage = (id: string) => {
    setUploadError(null);
    const nextItems = customImages.filter((item) => item.id !== id);
    void persistCustomImages(nextItems);
  };

  return {
    customImages,
    uploadError,
    setUploadError,
    addImageFromFile,
    deleteCustomImage,
  };
}

interface SketchPickerGridProps {
  selectedSrc: string | null;
  onSelect: (src: string) => void;
}

export const SketchPickerGrid: React.FC<SketchPickerGridProps> = ({ selectedSrc, onSelect }) => (
  <div className="grid grid-cols-3 gap-2">
    {WATERMARK_PRESETS.map((preset) => {
      const isSelected = selectedSrc === preset.src;
      return (
        <button
          key={preset.id}
          type="button"
          onClick={() => onSelect(preset.src)}
          aria-label={preset.label}
          title={preset.label}
          aria-pressed={isSelected}
          className={`group flex aspect-square items-center justify-center rounded-xl border bg-white p-2 transition-colors ${
            isSelected
              ? 'border-blue-700 ring-2 ring-blue-700/20 dark:border-blue-500 dark:ring-blue-500/40'
              : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-500'
          }`}
        >
          <img
            src={preset.src}
            alt={preset.label}
            referrerPolicy="no-referrer"
            className="h-full w-full object-contain opacity-85 transition-opacity group-hover:opacity-100"
          />
        </button>
      );
    })}
  </div>
);

interface CustomLibraryGridProps {
  items: CustomWatermarkItem[];
  selectedSrc: string | null;
  onSelect: (dataUrl: string) => void;
  onDelete: (id: string) => void;
  onUploadClick: () => void;
}

export const CustomLibraryGrid: React.FC<CustomLibraryGridProps> = ({
  items,
  selectedSrc,
  onSelect,
  onDelete,
  onUploadClick,
}) => (
  <div className="space-y-2.5">
    {items.length > 0 && (
      <div className="grid grid-cols-3 gap-2">
        {items.map((item) => {
          const isSelected = selectedSrc === item.dataUrl;
          return (
            <div key={item.id} className="relative">
              <button
                type="button"
                onClick={() => onSelect(item.dataUrl)}
                aria-label={item.name}
                title={item.name}
                aria-pressed={isSelected}
                className={`group flex aspect-square w-full items-center justify-center rounded-xl border bg-white p-2 transition-colors ${
                  isSelected
                    ? 'border-blue-700 ring-2 ring-blue-700/20 dark:border-blue-500 dark:ring-blue-500/40'
                    : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-700 dark:hover:border-zinc-500'
                }`}
              >
                <img
                  src={item.dataUrl}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(item.id);
                }}
                aria-label={`Remove ${item.name} from custom images`}
                title="Remove"
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white/95 text-zinc-500 shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-300 dark:hover:border-red-900 dark:hover:bg-red-950 dark:hover:text-red-300"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    )}

    <button
      type="button"
      onClick={onUploadClick}
      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-500 dark:hover:bg-zinc-800"
    >
      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
      Upload Custom
    </button>
  </div>
);

interface ToneToggleGroupProps {
  value: WatermarkTone;
  onChange: (tone: WatermarkTone) => void;
  ariaLabel: string;
}

export const ToneToggleGroup: React.FC<ToneToggleGroupProps> = ({
  value,
  onChange,
  ariaLabel,
}) => (
  <div className="flex items-center justify-between gap-2 pt-0.5">
    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Tone</span>
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900"
    >
      {TONE_OPTIONS.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              active
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);

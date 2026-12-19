import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ImagePlus, Trash2, X } from 'lucide-react';
import type { CardDraft, WatermarkTone } from '../types/card';
import {
  compressWatermarkImage,
  getWatermarkFilter,
  getWatermarkMaskStyle,
} from '../utils/cardLogic';
import { idbSet, loadWithMigration, STORAGE_KEYS } from '../utils/storage';

const TONE_OPTIONS: Array<{ value: WatermarkTone; label: string }> = [
  { value: 'color', label: 'Colour' },
  { value: 'bw', label: 'B&W' },
  { value: 'sepia', label: 'Sepia' },
];

interface WatermarkPreset {
  id: string;
  label: string;
  src: string;
}

interface CustomWatermarkItem {
  id: string;
  name: string;
  dataUrl: string;
}

interface WatermarkUiState {
  leftSketchOpen: boolean;
  leftCustomOpen: boolean;
  rightSketchOpen: boolean;
  rightCustomOpen: boolean;
}

const DEFAULT_UI_STATE: WatermarkUiState = {
  leftSketchOpen: true,
  leftCustomOpen: false,
  rightSketchOpen: false,
  rightCustomOpen: false,
};

const WATERMARK_PRESETS: WatermarkPreset[] = [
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

function sanitizeCustomWatermarks(input: unknown): CustomWatermarkItem[] {
  if (!Array.isArray(input)) return [];
  return input.filter(
    (item): item is CustomWatermarkItem =>
      Boolean(item) &&
      typeof (item as CustomWatermarkItem).id === 'string' &&
      typeof (item as CustomWatermarkItem).dataUrl === 'string' &&
      (item as CustomWatermarkItem).dataUrl.length > 0
  );
}

function sanitizeUiState(input: unknown): WatermarkUiState {
  if (!input || typeof input !== 'object') return DEFAULT_UI_STATE;
  const parsed = input as Partial<WatermarkUiState>;
  return {
    leftSketchOpen:
      typeof parsed.leftSketchOpen === 'boolean'
        ? parsed.leftSketchOpen
        : DEFAULT_UI_STATE.leftSketchOpen,
    leftCustomOpen:
      typeof parsed.leftCustomOpen === 'boolean'
        ? parsed.leftCustomOpen
        : DEFAULT_UI_STATE.leftCustomOpen,
    rightSketchOpen:
      typeof parsed.rightSketchOpen === 'boolean'
        ? parsed.rightSketchOpen
        : DEFAULT_UI_STATE.rightSketchOpen,
    rightCustomOpen:
      typeof parsed.rightCustomOpen === 'boolean'
        ? parsed.rightCustomOpen
        : DEFAULT_UI_STATE.rightCustomOpen,
  };
}

function loadCustomWatermarks(): CustomWatermarkItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_WATERMARKS);
    if (!raw) return [];
    return sanitizeCustomWatermarks(JSON.parse(raw));
  } catch {
    return [];
  }
}

function loadUiState(): WatermarkUiState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WATERMARK_UI);
    if (!raw) return DEFAULT_UI_STATE;
    return sanitizeUiState(JSON.parse(raw));
  } catch {
    return DEFAULT_UI_STATE;
  }
}

interface WatermarkControlsProps {
  draft: CardDraft;
  onChange: (updater: (prev: CardDraft) => CardDraft) => void;
}

interface SketchPickerGridProps {
  selectedSrc: string | null;
  onSelect: (src: string) => void;
}

const SketchPickerGrid: React.FC<SketchPickerGridProps> = ({ selectedSrc, onSelect }) => (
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
              ? 'border-blue-700 ring-2 ring-blue-700/20'
              : 'border-zinc-200 hover:border-zinc-300'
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

const CustomLibraryGrid: React.FC<CustomLibraryGridProps> = ({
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
                    ? 'border-blue-700 ring-2 ring-blue-700/20'
                    : 'border-zinc-200 hover:border-zinc-300'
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
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white/95 text-zinc-500 shadow-xs transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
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
      className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50"
    >
      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
      Upload Custom
    </button>
  </div>
);

export const WatermarkControls: React.FC<WatermarkControlsProps> = ({ draft, onChange }) => {
  const leftInputRef = useRef<HTMLInputElement | null>(null);
  const rightInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [customImages, setCustomImages] = useState<CustomWatermarkItem[]>(loadCustomWatermarks);
  const [uiState, setUiState] = useState<WatermarkUiState>(loadUiState);
  const uiReadyRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [migratedImages, migratedUi] = await Promise.all([
        loadWithMigration<CustomWatermarkItem[]>(STORAGE_KEYS.CUSTOM_WATERMARKS),
        loadWithMigration<WatermarkUiState>(STORAGE_KEYS.WATERMARK_UI),
      ]);
      if (!active) return;
      if (migratedImages !== undefined) {
        setCustomImages(sanitizeCustomWatermarks(migratedImages));
      }
      if (migratedUi !== undefined) {
        setUiState(sanitizeUiState(migratedUi));
      }
      uiReadyRef.current = true;
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!uiReadyRef.current) return;
    void idbSet(STORAGE_KEYS.WATERMARK_UI, uiState);
  }, [uiState]);

  const toggleSection = (key: keyof WatermarkUiState) => {
    setUiState((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const persistCustomImages = async (nextItems: CustomWatermarkItem[]): Promise<boolean> => {
    const saved = await idbSet(STORAGE_KEYS.CUSTOM_WATERMARKS, nextItems);
    if (saved) {
      setCustomImages(nextItems);
      return true;
    }
    setUploadError('Could not save image to device storage. Check available space and try again.');
    return false;
  };

  const handleFileSelected = async (
    side: 'left' | 'right',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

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
        if (!saved) return;
      }

      onChange((prev) => ({
        ...prev,
        ...(side === 'left'
          ? { leftWatermarkDataUrl: dataUrl }
          : { rightWatermarkDataUrl: dataUrl }),
      }));
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to process image file.'
      );
    }
  };

  const handleDeleteCustomImage = (id: string) => {
    setUploadError(null);
    const nextItems = customImages.filter((item) => item.id !== id);
    void persistCustomImages(nextItems);
  };

  const leftPercent = Math.round(draft.leftWatermarkOpacity * 100);
  const rightPercent = Math.round(draft.rightWatermarkOpacity * 100);
  const leftFade = Math.round(draft.leftWatermarkFade);
  const rightFade = Math.round(draft.rightWatermarkFade);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-zinc-900">Panel Watermarks</h3>
        <p className="mt-0.5 text-xs text-zinc-500">
          Pick a built-in sketch or save custom crests to sit centered behind each page.
        </p>
      </div>

      {uploadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {uploadError}
        </div>
      )}

      <input
        ref={leftInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileSelected('left', e)}
        className="hidden"
      />
      <input
        ref={rightInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileSelected('right', e)}
        className="hidden"
      />

      {/* Left Watermark Slot */}
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-800">Left Watermark</span>
          {draft.leftWatermarkDataUrl && (
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, leftWatermarkDataUrl: null }))
              }
              aria-label="Remove left watermark"
              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {draft.leftWatermarkDataUrl && (
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1">
              <img
                src={draft.leftWatermarkDataUrl}
                alt="Left watermark thumbnail"
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain transition-opacity duration-75"
                style={{
                  opacity: draft.leftWatermarkOpacity,
                  filter: getWatermarkFilter(draft.leftWatermarkTone),
                  ...getWatermarkMaskStyle(draft.leftWatermarkFade),
                }}
              />
            </div>
            <div className="flex-1 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="left-watermark-opacity" className="font-medium text-zinc-700">
                    Opacity
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                    {leftPercent}%
                  </span>
                </div>
                <input
                  id="left-watermark-opacity"
                  type="range"
                  min={3}
                  max={75}
                  step={1}
                  value={leftPercent}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      leftWatermarkOpacity: Number(e.target.value) / 100,
                    }))
                  }
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="left-watermark-fade" className="font-medium text-zinc-700">
                    Edge fade
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                    {leftFade === 0 ? 'Off' : `${leftFade}%`}
                  </span>
                </div>
                <input
                  id="left-watermark-fade"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={leftFade}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      leftWatermarkFade: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700"
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-xs font-medium text-zinc-700">Tone</span>
                <div
                  role="group"
                  aria-label="Left watermark tone"
                  className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5"
                >
                  {TONE_OPTIONS.map((opt) => {
                    const active = draft.leftWatermarkTone === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onChange((prev) => ({ ...prev, leftWatermarkTone: opt.value }))
                        }
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-zinc-900 text-white'
                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Left: Sketch Library Dropdown */}
        <div className="border-t border-zinc-200/80 pt-2.5">
          <button
            type="button"
            onClick={() => toggleSection('leftSketchOpen')}
            aria-expanded={uiState.leftSketchOpen}
            className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900"
          >
            <span>Sketch library ({WATERMARK_PRESETS.length})</span>
            {uiState.leftSketchOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {uiState.leftSketchOpen && (
            <div className="mt-2.5">
              <SketchPickerGrid
                selectedSrc={draft.leftWatermarkDataUrl}
                onSelect={(src) =>
                  onChange((prev) => ({ ...prev, leftWatermarkDataUrl: src }))
                }
              />
            </div>
          )}
        </div>

        {/* Left: Custom Images Dropdown */}
        <div className="border-t border-zinc-200/80 pt-2.5">
          <button
            type="button"
            onClick={() => toggleSection('leftCustomOpen')}
            aria-expanded={uiState.leftCustomOpen}
            className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900"
          >
            <span>Custom images ({customImages.length})</span>
            {uiState.leftCustomOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          {uiState.leftCustomOpen && (
            <div className="mt-2.5">
              <CustomLibraryGrid
                items={customImages}
                selectedSrc={draft.leftWatermarkDataUrl}
                onSelect={(dataUrl) =>
                  onChange((prev) => ({ ...prev, leftWatermarkDataUrl: dataUrl }))
                }
                onDelete={handleDeleteCustomImage}
                onUploadClick={() => leftInputRef.current?.click()}
              />
            </div>
          )}
        </div>
      </div>

      {/* Mirror Option */}
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5">
        <div>
          <span className="block text-xs font-semibold text-zinc-900">
            Use first image on both pages
          </span>
        </div>
        <input
          type="checkbox"
          checked={draft.useSameWatermarkOnBoth}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, useSameWatermarkOnBoth: e.target.checked }))
          }
          className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
        />
      </label>

      {/* Right Watermark Slot */}
      <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-800">
            Right Watermark
          </span>
          {!draft.useSameWatermarkOnBoth ? (
            draft.rightWatermarkDataUrl && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, rightWatermarkDataUrl: null }))
                }
                aria-label="Remove right watermark"
                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )
          ) : (
            <span className="text-xs text-zinc-500">Using left image</span>
          )}
        </div>

        {(draft.useSameWatermarkOnBoth
          ? draft.leftWatermarkDataUrl
          : draft.rightWatermarkDataUrl) && (
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1">
              <img
                src={
                  (draft.useSameWatermarkOnBoth
                    ? draft.leftWatermarkDataUrl
                    : draft.rightWatermarkDataUrl) ?? ''
                }
                alt="Right watermark thumbnail"
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain transition-opacity duration-75"
                style={{
                  opacity: draft.rightWatermarkOpacity,
                  filter: getWatermarkFilter(draft.rightWatermarkTone),
                  ...getWatermarkMaskStyle(draft.rightWatermarkFade),
                }}
              />
            </div>
            <div className="flex-1 space-y-2.5">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="right-watermark-opacity" className="font-medium text-zinc-700">
                    Opacity
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                    {rightPercent}%
                  </span>
                </div>
                <input
                  id="right-watermark-opacity"
                  type="range"
                  min={3}
                  max={75}
                  step={1}
                  value={rightPercent}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      rightWatermarkOpacity: Number(e.target.value) / 100,
                    }))
                  }
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="right-watermark-fade" className="font-medium text-zinc-700">
                    Edge fade
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums">
                    {rightFade === 0 ? 'Off' : `${rightFade}%`}
                  </span>
                </div>
                <input
                  id="right-watermark-fade"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={rightFade}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      rightWatermarkFade: Number(e.target.value),
                    }))
                  }
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700"
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-xs font-medium text-zinc-700">Tone</span>
                <div
                  role="group"
                  aria-label="Right watermark tone"
                  className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5"
                >
                  {TONE_OPTIONS.map((opt) => {
                    const active = draft.rightWatermarkTone === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onChange((prev) => ({ ...prev, rightWatermarkTone: opt.value }))
                        }
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-zinc-900 text-white'
                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {!draft.useSameWatermarkOnBoth && (
          <>
            {/* Right: Sketch Library Dropdown */}
            <div className="border-t border-zinc-200/80 pt-2.5">
              <button
                type="button"
                onClick={() => toggleSection('rightSketchOpen')}
                aria-expanded={uiState.rightSketchOpen}
                className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900"
              >
                <span>Sketch library ({WATERMARK_PRESETS.length})</span>
                {uiState.rightSketchOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {uiState.rightSketchOpen && (
                <div className="mt-2.5">
                  <SketchPickerGrid
                    selectedSrc={draft.rightWatermarkDataUrl}
                    onSelect={(src) =>
                      onChange((prev) => ({ ...prev, rightWatermarkDataUrl: src }))
                    }
                  />
                </div>
              )}
            </div>

            {/* Right: Custom Images Dropdown */}
            <div className="border-t border-zinc-200/80 pt-2.5">
              <button
                type="button"
                onClick={() => toggleSection('rightCustomOpen')}
                aria-expanded={uiState.rightCustomOpen}
                className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900"
              >
                <span>Custom images ({customImages.length})</span>
                {uiState.rightCustomOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              {uiState.rightCustomOpen && (
                <div className="mt-2.5">
                  <CustomLibraryGrid
                    items={customImages}
                    selectedSrc={draft.rightWatermarkDataUrl}
                    onSelect={(dataUrl) =>
                      onChange((prev) => ({ ...prev, rightWatermarkDataUrl: dataUrl }))
                    }
                    onDelete={handleDeleteCustomImage}
                    onUploadClick={() => rightInputRef.current?.click()}
                  />
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

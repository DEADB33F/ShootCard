import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import type { ShootDayDraft } from '../types/gamebook';
import { getWatermarkFilter, getWatermarkMaskStyle } from '../utils/gamebookLogic';
import { idbGet, idbSet, STORAGE_KEYS } from '../utils/storage';
import {
  CustomLibraryGrid,
  SketchPickerGrid,
  ToneToggleGroup,
  useCustomImageLibrary,
  WATERMARK_PRESETS,
} from './ImagePickerParts';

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

export interface WatermarkFocusSignal {
  side: 'left' | 'right';
  nonce: number;
}

interface WatermarkControlsProps {
  draft: ShootDayDraft;
  onChange: (updater: (prev: ShootDayDraft) => ShootDayDraft) => void;
  focusSignal?: WatermarkFocusSignal | null;
  hideHeading?: boolean;
}

export const WatermarkControls: React.FC<WatermarkControlsProps> = ({
  draft,
  onChange,
  focusSignal = null,
  hideHeading = false,
}) => {
  const leftInputRef = useRef<HTMLInputElement | null>(null);
  const rightInputRef = useRef<HTMLInputElement | null>(null);
  const leftSlotRef = useRef<HTMLDivElement | null>(null);
  const rightSlotRef = useRef<HTMLDivElement | null>(null);
  const { customImages, uploadError, addImageFromFile, deleteCustomImage } =
    useCustomImageLibrary();
  const [uiState, setUiState] = useState<WatermarkUiState>(DEFAULT_UI_STATE);
  const uiReadyRef = useRef<boolean>(false);
  const forcedCustomSideRef = useRef<'left' | 'right' | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const savedUi = await idbGet<WatermarkUiState>(STORAGE_KEYS.WATERMARK_UI);
      if (!active) return;
      if (savedUi !== undefined) {
        const hydrated = sanitizeUiState(savedUi);
        if (forcedCustomSideRef.current === 'left') hydrated.leftCustomOpen = true;
        if (forcedCustomSideRef.current === 'right') hydrated.rightCustomOpen = true;
        setUiState(hydrated);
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

  useEffect(() => {
    if (!focusSignal) return;
    forcedCustomSideRef.current = focusSignal.side;
    setUiState((prev) => ({
      ...prev,
      ...(focusSignal.side === 'left'
        ? { leftCustomOpen: true }
        : { rightCustomOpen: true }),
    }));
    const timer = window.setTimeout(() => {
      const targetEl =
        focusSignal.side === 'left' ? leftSlotRef.current : rightSlotRef.current;
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [focusSignal]);

  const toggleSection = (key: keyof WatermarkUiState) => {
    setUiState((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleFileSelected = async (
    side: 'left' | 'right',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const dataUrl = await addImageFromFile(file);
    if (!dataUrl) return;

    onChange((prev) => ({
      ...prev,
      ...(side === 'left'
        ? { leftWatermarkDataUrl: dataUrl }
        : { rightWatermarkDataUrl: dataUrl }),
    }));
  };

  const leftPercent = Math.round(draft.leftWatermarkOpacity * 100);
  const rightPercent = Math.round(draft.rightWatermarkOpacity * 100);
  const leftFade = Math.round(draft.leftWatermarkFade);
  const rightFade = Math.round(draft.rightWatermarkFade);

  return (
    <div className="space-y-4">
      {!hideHeading && (
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Panel Watermarks
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Pick from the example library or upload custom images.
          </p>
        </div>
      )}

      {uploadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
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
      <div
        ref={leftSlotRef}
        className="scroll-mt-36 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Left Watermark
          </span>
          {draft.leftWatermarkDataUrl && (
            <button
              type="button"
              onClick={() =>
                onChange((prev) => ({ ...prev, leftWatermarkDataUrl: null }))
              }
              aria-label="Remove left watermark"
              className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {draft.leftWatermarkDataUrl && (
          <div className="flex items-center gap-3">
            {/* Keep thumbnail box white so black-ink line drawings remain visible */}
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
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
                  <label
                    htmlFor="left-watermark-opacity"
                    className="font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Opacity
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {leftPercent}%
                  </span>
                </div>
                <input
                  id="left-watermark-opacity"
                  type="range"
                  min={3}
                  max={100}
                  step={1}
                  value={leftPercent}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      leftWatermarkOpacity: Number(e.target.value) / 100,
                    }))
                  }
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700 dark:accent-blue-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="left-watermark-fade"
                    className="font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Edge fade
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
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
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700 dark:accent-blue-500"
                />
              </div>
              <ToneToggleGroup
                value={draft.leftWatermarkTone}
                onChange={(tone) =>
                  onChange((prev) => ({ ...prev, leftWatermarkTone: tone }))
                }
                ariaLabel="Left watermark tone"
              />
            </div>
          </div>
        )}

        {/* Left: Sketch Library Dropdown */}
        <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
          <button
            type="button"
            onClick={() => toggleSection('leftSketchOpen')}
            aria-expanded={uiState.leftSketchOpen}
            className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
        <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
          <button
            type="button"
            onClick={() => toggleSection('leftCustomOpen')}
            aria-expanded={uiState.leftCustomOpen}
            className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
                onDelete={deleteCustomImage}
                onUploadClick={() => leftInputRef.current?.click()}
              />
            </div>
          )}
        </div>
      </div>

      {/* Mirror Option */}
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 dark:border-zinc-700 dark:bg-zinc-900">
        <div>
          <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Use first image on both pages
          </span>
        </div>
        <input
          type="checkbox"
          checked={draft.useSameWatermarkOnBoth}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, useSameWatermarkOnBoth: e.target.checked }))
          }
          className="h-5 w-5 rounded border-zinc-300 text-blue-700 focus:ring-blue-700 dark:border-zinc-600 dark:bg-zinc-950"
        />
      </label>

      {/* Right Watermark Slot */}
      <div
        ref={rightSlotRef}
        className="scroll-mt-36 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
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
                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )
          ) : (
            <span className="text-xs text-zinc-500 dark:text-zinc-400">Using left image</span>
          )}
        </div>

        {(draft.useSameWatermarkOnBoth
          ? draft.leftWatermarkDataUrl
          : draft.rightWatermarkDataUrl) && (
          <div className="flex items-center gap-3">
            {/* Keep thumbnail box white so black-ink line drawings remain visible */}
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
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
                  <label
                    htmlFor="right-watermark-opacity"
                    className="font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Opacity
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                    {rightPercent}%
                  </span>
                </div>
                <input
                  id="right-watermark-opacity"
                  type="range"
                  min={3}
                  max={100}
                  step={1}
                  value={rightPercent}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      rightWatermarkOpacity: Number(e.target.value) / 100,
                    }))
                  }
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700 dark:accent-blue-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="right-watermark-fade"
                    className="font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Edge fade
                  </label>
                  <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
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
                  className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700 dark:accent-blue-500"
                />
              </div>
              <ToneToggleGroup
                value={draft.rightWatermarkTone}
                onChange={(tone) =>
                  onChange((prev) => ({ ...prev, rightWatermarkTone: tone }))
                }
                ariaLabel="Right watermark tone"
              />
            </div>
          </div>
        )}

        {!draft.useSameWatermarkOnBoth && (
          <>
            {/* Right: Sketch Library Dropdown */}
            <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
              <button
                type="button"
                onClick={() => toggleSection('rightSketchOpen')}
                aria-expanded={uiState.rightSketchOpen}
                className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
            <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
              <button
                type="button"
                onClick={() => toggleSection('rightCustomOpen')}
                aria-expanded={uiState.rightCustomOpen}
                className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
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
                    onDelete={deleteCustomImage}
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

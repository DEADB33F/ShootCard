import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import type { SeasonSummaryAppearance } from '../types/gamebook';
import { getWatermarkFilter, getWatermarkMaskStyle } from '../utils/gamebookLogic';
import {
  CustomLibraryGrid,
  SketchPickerGrid,
  ToneToggleGroup,
  useCustomImageLibrary,
  WATERMARK_PRESETS,
} from './ImagePickerParts';

interface SeasonSummaryImageControlsProps {
  appearance: SeasonSummaryAppearance;
  onChange: (updater: (prev: SeasonSummaryAppearance) => SeasonSummaryAppearance) => void;
  headerSectionRef?: React.RefObject<HTMLDivElement | null>;
  headerOpenSignal?: number;
}

export const SeasonSummaryImageControls: React.FC<SeasonSummaryImageControlsProps> = ({
  appearance,
  onChange,
  headerSectionRef,
  headerOpenSignal = 0,
}) => {
  const headerInputRef = useRef<HTMLInputElement | null>(null);
  const watermarkInputRef = useRef<HTMLInputElement | null>(null);
  const { customImages, uploadError, addImageFromFile, deleteCustomImage } =
    useCustomImageLibrary();

  const [headerSketchOpen, setHeaderSketchOpen] = useState(false);
  const [headerCustomOpen, setHeaderCustomOpen] = useState(false);
  const [watermarkSketchOpen, setWatermarkSketchOpen] = useState(false);
  const [watermarkCustomOpen, setWatermarkCustomOpen] = useState(false);

  useEffect(() => {
    if (headerOpenSignal > 0) {
      setHeaderCustomOpen(true);
    }
  }, [headerOpenSignal]);

  const handleFileSelected = async (
    target: 'header' | 'watermark',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const dataUrl = await addImageFromFile(file);
    if (!dataUrl) return;

    onChange((prev) => ({
      ...prev,
      ...(target === 'header'
        ? { headerImageDataUrl: dataUrl }
        : { watermarkDataUrl: dataUrl }),
    }));
  };

  const watermarkPercent = Math.round(appearance.watermarkOpacity * 100);
  const watermarkFade = Math.round(appearance.watermarkFade);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          Printout Images
        </h3>
        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
          Add a shoot logo / header image, add / edit page watermark
        </p>
      </div>

      {uploadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-200">
          {uploadError}
        </div>
      )}

      <input
        ref={headerInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileSelected('header', e)}
        className="hidden"
      />
      <input
        ref={watermarkInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleFileSelected('watermark', e)}
        className="hidden"
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
        {/* Header Image Slot (no opacity or edge fade sliders) */}
        <div
          ref={headerSectionRef}
          className="scroll-mt-32 space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Header Image
            </span>
            {appearance.headerImageDataUrl && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, headerImageDataUrl: null }))
                }
                aria-label="Remove season summary header image"
                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {appearance.headerImageDataUrl && (
            <div className="flex items-center gap-3">
              {/* Keep thumbnail box white so black-ink line drawings remain visible */}
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
                <img
                  src={appearance.headerImageDataUrl}
                  alt="Season summary header thumbnail"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                  style={{
                    filter: getWatermarkFilter(appearance.headerImageTone),
                  }}
                />
              </div>
              <div className="min-w-0 flex-1">
                <ToneToggleGroup
                  value={appearance.headerImageTone}
                  onChange={(tone) =>
                    onChange((prev) => ({ ...prev, headerImageTone: tone }))
                  }
                  ariaLabel="Header image tone"
                />
              </div>
            </div>
          )}

          {/* Header: Sketch Library Dropdown */}
          <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
            <button
              type="button"
              onClick={() => setHeaderSketchOpen((prev) => !prev)}
              aria-expanded={headerSketchOpen}
              className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <span>Sketch library ({WATERMARK_PRESETS.length})</span>
              {headerSketchOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {headerSketchOpen && (
              <div className="mt-2.5">
                <SketchPickerGrid
                  selectedSrc={appearance.headerImageDataUrl}
                  onSelect={(src) =>
                    onChange((prev) => ({ ...prev, headerImageDataUrl: src }))
                  }
                />
              </div>
            )}
          </div>

          {/* Header: Custom Images Dropdown */}
          <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
            <button
              type="button"
              onClick={() => setHeaderCustomOpen((prev) => !prev)}
              aria-expanded={headerCustomOpen}
              className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <span>Custom images ({customImages.length})</span>
              {headerCustomOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {headerCustomOpen && (
              <div className="mt-2.5">
                <CustomLibraryGrid
                  items={customImages}
                  selectedSrc={appearance.headerImageDataUrl}
                  onSelect={(dataUrl) =>
                    onChange((prev) => ({ ...prev, headerImageDataUrl: dataUrl }))
                  }
                  onDelete={deleteCustomImage}
                  onUploadClick={() => headerInputRef.current?.click()}
                />
              </div>
            )}
          </div>
        </div>

        {/* Page Watermark Slot (full controls matching shoot card watermark selector) */}
        <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-800/40">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Page Watermark
            </span>
            {appearance.watermarkDataUrl && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, watermarkDataUrl: null }))
                }
                aria-label="Remove season summary watermark"
                className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-red-900 dark:hover:bg-red-950/60 dark:hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {appearance.watermarkDataUrl && (
            <div className="flex items-center gap-3">
              {/* Keep thumbnail box white so black-ink line drawings remain visible */}
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-700">
                <img
                  src={appearance.watermarkDataUrl}
                  alt="Season summary watermark thumbnail"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain transition-opacity duration-75"
                  style={{
                    opacity: appearance.watermarkOpacity,
                    filter: getWatermarkFilter(appearance.watermarkTone),
                    ...getWatermarkMaskStyle(appearance.watermarkFade),
                  }}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="season-watermark-opacity"
                      className="font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Opacity
                    </label>
                    <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {watermarkPercent}%
                    </span>
                  </div>
                  <input
                    id="season-watermark-opacity"
                    type="range"
                    min={3}
                    max={100}
                    step={1}
                    value={watermarkPercent}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        watermarkOpacity: Number(e.target.value) / 100,
                      }))
                    }
                    className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700 dark:accent-blue-500"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="season-watermark-fade"
                      className="font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Edge fade
                    </label>
                    <span className="font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                      {watermarkFade === 0 ? 'Off' : `${watermarkFade}%`}
                    </span>
                  </div>
                  <input
                    id="season-watermark-fade"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={watermarkFade}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        watermarkFade: Number(e.target.value),
                      }))
                    }
                    className="mt-1.5 h-2 w-full cursor-pointer accent-blue-700 dark:accent-blue-500"
                  />
                </div>
                <ToneToggleGroup
                  value={appearance.watermarkTone}
                  onChange={(tone) =>
                    onChange((prev) => ({ ...prev, watermarkTone: tone }))
                  }
                  ariaLabel="Season summary watermark tone"
                />
              </div>
            </div>
          )}

          {/* Watermark: Sketch Library Dropdown */}
          <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
            <button
              type="button"
              onClick={() => setWatermarkSketchOpen((prev) => !prev)}
              aria-expanded={watermarkSketchOpen}
              className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <span>Sketch library ({WATERMARK_PRESETS.length})</span>
              {watermarkSketchOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {watermarkSketchOpen && (
              <div className="mt-2.5">
                <SketchPickerGrid
                  selectedSrc={appearance.watermarkDataUrl}
                  onSelect={(src) =>
                    onChange((prev) => ({ ...prev, watermarkDataUrl: src }))
                  }
                />
              </div>
            )}
          </div>

          {/* Watermark: Custom Images Dropdown */}
          <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-700/80">
            <button
              type="button"
              onClick={() => setWatermarkCustomOpen((prev) => !prev)}
              aria-expanded={watermarkCustomOpen}
              className="flex min-h-[32px] w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <span>Custom images ({customImages.length})</span>
              {watermarkCustomOpen ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            {watermarkCustomOpen && (
              <div className="mt-2.5">
                <CustomLibraryGrid
                  items={customImages}
                  selectedSrc={appearance.watermarkDataUrl}
                  onSelect={(dataUrl) =>
                    onChange((prev) => ({ ...prev, watermarkDataUrl: dataUrl }))
                  }
                  onDelete={deleteCustomImage}
                  onUploadClick={() => watermarkInputRef.current?.click()}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { CardDraft } from '../types/card';
import { compressWatermarkImage } from '../utils/cardLogic';

interface WatermarkControlsProps {
  draft: CardDraft;
  onChange: (updater: (prev: CardDraft) => CardDraft) => void;
}

export const WatermarkControls: React.FC<WatermarkControlsProps> = ({ draft, onChange }) => {
  const leftInputRef = useRef<HTMLInputElement | null>(null);
  const rightInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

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

  const leftPercent = Math.round(draft.leftWatermarkOpacity * 100);
  const rightPercent = Math.round(draft.rightWatermarkOpacity * 100);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-zinc-900">Panel Watermarks</h3>
        <p className="mt-0.5 text-xs text-zinc-500">
          Optional crest or background image centered behind the text on each side.
        </p>
      </div>

      {uploadError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {uploadError}
        </div>
      )}

      {/* Left Watermark Slot */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-zinc-800">Left Watermark</span>
          <div className="flex items-center gap-2">
            <input
              ref={leftInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileSelected('left', e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => leftInputRef.current?.click()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              {draft.leftWatermarkDataUrl ? 'Replace' : 'Upload Image'}
            </button>
            {draft.leftWatermarkDataUrl && (
              <button
                type="button"
                onClick={() =>
                  onChange((prev) => ({ ...prev, leftWatermarkDataUrl: null }))
                }
                aria-label="Remove left watermark"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {draft.leftWatermarkDataUrl && (
          <div className="flex items-center gap-3 pt-1">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 shrink-0">
              <img
                src={draft.leftWatermarkDataUrl}
                alt="Left watermark thumbnail"
                className="h-full w-full object-contain transition-opacity duration-75"
                style={{ opacity: draft.leftWatermarkOpacity }}
              />
            </div>
            <div className="flex-1">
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
          </div>
        )}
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
      <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-zinc-800">
            Right Watermark
          </span>
          {!draft.useSameWatermarkOnBoth ? (
            <div className="flex items-center gap-2">
              <input
                ref={rightInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleFileSelected('right', e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => rightInputRef.current?.click()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {draft.rightWatermarkDataUrl ? 'Replace' : 'Upload Image'}
              </button>
              {draft.rightWatermarkDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({ ...prev, rightWatermarkDataUrl: null }))
                  }
                  aria-label="Remove right watermark"
                  className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <span className="text-xs text-zinc-500">Using left image</span>
          )}
        </div>

        {(draft.useSameWatermarkOnBoth
          ? draft.leftWatermarkDataUrl
          : draft.rightWatermarkDataUrl) && (
          <div className="flex items-center gap-3 pt-1">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-zinc-200 bg-white p-1 shrink-0">
              <img
                src={
                  (draft.useSameWatermarkOnBoth
                    ? draft.leftWatermarkDataUrl
                    : draft.rightWatermarkDataUrl) ?? ''
                }
                alt="Right watermark thumbnail"
                className="h-full w-full object-contain transition-opacity duration-75"
                style={{ opacity: draft.rightWatermarkOpacity }}
              />
            </div>
            <div className="flex-1">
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
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CardDraft, GeneratedCardCopy, PaperSpec } from '../types/card';
import {
  computeAutoFitNamesLayout,
  computeBagMetrics,
  getWatermarkFilter,
  getWatermarkMaskStyle,
} from '../utils/cardLogic';

interface CardSheetProps {
  draft: CardDraft;
  spec: PaperSpec;
  copy: GeneratedCardCopy;
  totalCopies: number;
  isPrint?: boolean;
}

export const CardSheet: React.FC<CardSheetProps> = ({
  draft,
  spec,
  copy,
  totalCopies,
  isPrint = false,
}) => {
  const scaleFactor = spec.panelHeightMm / 105;
  const hasNames = copy.orderedNames.length > 0;
  const hasRightHeader = (draft.rightHeader ?? '').trim().length > 0;

  const baseMetrics = useMemo(
    () => computeAutoFitNamesLayout(copy.orderedNames, spec, hasRightHeader),
    [copy.orderedNames, spec, hasRightHeader]
  );

  const bagMetrics = useMemo(
    () => computeBagMetrics(draft.quarryItems, draft.shotCount, draft.showShotAverage),
    [draft.quarryItems, draft.shotCount, draft.showShotAverage]
  );

  // Fine-grained DOM safety shrink for right names list
  const rightListRef = useRef<HTMLDivElement | null>(null);
  const [overflowScale, setOverflowScale] = useState(1);

  // Fine-grained DOM safety shrink for left panel: shrink Notes first so quarry stays prominent
  const leftPanelRef = useRef<HTMLElement | null>(null);
  const [notesScale, setNotesScale] = useState(1);
  const [leftScale, setLeftScale] = useState(1);

  const hasNotes = (draft.leftNotes ?? '').trim().length > 0;

  useLayoutEffect(() => {
    setOverflowScale(1);
  }, [copy.orderedNames, spec.id, draft.fontStyle, draft.rightHeader, draft.highlightTopName]);

  useLayoutEffect(() => {
    setNotesScale(1);
    setLeftScale(1);
  }, [
    draft.eventTitle,
    draft.eventDate,
    draft.locationOrHost,
    draft.leftNotes,
    draft.quarryItems,
    draft.shotCount,
    draft.showShotAverage,
    draft.fontStyle,
    spec.id,
  ]);

  useLayoutEffect(() => {
    const el = rightListRef.current;
    if (!el) return;
    if (el.scrollHeight > el.clientHeight + 1 && overflowScale > 0.68) {
      setOverflowScale((prev) => +(prev - 0.04).toFixed(2));
    }
  }, [overflowScale, copy.orderedNames, spec.id]);

  useLayoutEffect(() => {
    const el = leftPanelRef.current;
    if (!el) return;
    if (el.scrollHeight <= el.clientHeight + 1) return;

    // Stage 1: shrink Notes first before reducing the quarry list size
    if (hasNotes && notesScale > 0.62) {
      setNotesScale((prev) => Math.max(0.62, +(prev - 0.04).toFixed(2)));
      return;
    }

    // Stage 2: only shrink the rest of the left panel if it still overflows
    if (leftScale > 0.68) {
      setLeftScale((prev) => Math.max(0.68, +(prev - 0.04).toFixed(2)));
    }
  }, [notesScale, leftScale, hasNotes, draft.leftNotes, draft.quarryItems, spec.id]);

  // Adjust left-panel quarry density slightly when many items are present
  const visibleCount = bagMetrics.visibleItems.length;
  const quarryDensity =
    (visibleCount > 7 ? 0.82 : visibleCount > 5 ? 0.9 : 1) * leftScale;

  const titleFontFamily =
    draft.fontStyle === 'editorial' ? 'var(--font-display)' : 'var(--font-sans)';
  const bodyFontFamily = 'var(--font-sans)';

  const effectiveFontMm = +(baseMetrics.fontSizeMm * overflowScale).toFixed(2);
  const effectiveTopMm = +(baseMetrics.topNameSizeMm * overflowScale).toFixed(2);
  const effectiveGapMm = +(baseMetrics.rowGapMm * overflowScale).toFixed(2);

  const showCrease = isPrint ? draft.showFoldGuideInPrint : draft.showFoldGuideOnPreview;

  const topName = copy.orderedNames[0] ?? '';
  const remainingNames = copy.orderedNames.slice(1);

  const rightWatermarkSrc = draft.useSameWatermarkOnBoth
    ? draft.leftWatermarkDataUrl
    : draft.rightWatermarkDataUrl;

  return (
    <div
      className={isPrint ? 'print-card-page bg-white text-zinc-900' : 'bg-white text-zinc-900'}
      style={{
        width: `${spec.sheetWidthMm}mm`,
        height: `${spec.sheetHeightMm}mm`,
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        position: 'relative',
        boxSizing: 'border-box',
        fontFamily: bodyFontFamily,
        overflow: 'hidden',
      }}
    >
      {/* Center pre-scored fold line guide */}
      {showCrease && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            top: `${3 * scaleFactor}mm`,
            bottom: `${3 * scaleFactor}mm`,
            width: 0,
            borderLeft: isPrint ? '0.25mm dashed #D4D4D8' : '0.35mm dashed #CBD5E1',
            transform: 'translateX(-0.5px)',
            pointerEvents: 'none',
            zIndex: 10,
          }}
        />
      )}

      {/* LEFT INSIDE PANEL: Quarry Bag, Total, Optional Shots/Average & Unboxed Notes */}
      <section
        ref={leftPanelRef}
        style={{
          width: `${spec.panelWidthMm}mm`,
          height: `${spec.panelHeightMm}mm`,
          padding: `${baseMetrics.paddingYMm}mm ${baseMetrics.paddingXMm}mm`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: `${2.0 * scaleFactor * leftScale}mm`,
          boxSizing: 'border-box',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {draft.leftWatermarkDataUrl && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: `${4 * scaleFactor}mm`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          >
            <img
              src={draft.leftWatermarkDataUrl}
              alt=""
              style={{
                width: 'auto',
                height: 'auto',
                maxWidth: '86%',
                maxHeight: '86%',
                objectFit: 'contain',
                opacity: draft.leftWatermarkOpacity,
                filter: getWatermarkFilter(draft.leftWatermarkTone),
                ...getWatermarkMaskStyle(draft.leftWatermarkFade),
              }}
            />
          </div>
        )}

        <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 2 }}>
          <header style={{ marginBottom: `${2.0 * scaleFactor * leftScale}mm`, flexShrink: 0 }}>
            {draft.eventDate.trim() && (
              <div
                style={{
                  fontSize: `${2.15 * scaleFactor * leftScale}mm`,
                  lineHeight: 1.25,
                  color: '#52525B',
                  fontWeight: 500,
                  marginBottom: `${0.55 * scaleFactor * leftScale}mm`,
                }}
              >
                {draft.eventDate}
              </div>
            )}
            <h2
              style={{
                fontFamily: titleFontFamily,
                fontSize: `${4.0 * scaleFactor * leftScale}mm`,
                lineHeight: 1.15,
                fontWeight: 600,
                color: '#18181B',
                margin: 0,
                letterSpacing: '-0.015em',
              }}
            >
              {draft.eventTitle.trim() || ''}
            </h2>
            {draft.locationOrHost.trim() && (
              <div
                style={{
                  fontSize: `${2.2 * scaleFactor * leftScale}mm`,
                  lineHeight: 1.3,
                  color: '#52525B',
                  marginTop: `${0.55 * scaleFactor * leftScale}mm`,
                }}
              >
                {draft.locationOrHost}
              </div>
            )}
          </header>

          <div
            style={{
              height: '0.25mm',
              backgroundColor: '#E4E4E7',
              marginBottom: `${1.85 * scaleFactor * leftScale}mm`,
              flexShrink: 0,
            }}
          />

          {/* Visible Quarry List (blank or zero quantities omitted) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: `${1.55 * scaleFactor * quarryDensity}mm`,
            }}
          >
            {bagMetrics.visibleItems.map((item) => (
              <div key={item.id}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: `${2 * scaleFactor}mm`,
                  }}
                >
                  <span
                    style={{
                      fontSize: `${3.1 * scaleFactor * quarryDensity}mm`,
                      lineHeight: 1.22,
                      fontWeight: 600,
                      color: '#18181B',
                    }}
                  >
                    {item.name}
                  </span>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: `${3.1 * scaleFactor * quarryDensity}mm`,
                      lineHeight: 1.22,
                      fontWeight: 600,
                      color: '#18181B',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {item.numericQty}
                  </span>
                </div>
                {item.note.trim() && (
                  <div
                    style={{
                      fontSize: `${2.2 * scaleFactor * quarryDensity}mm`,
                      lineHeight: 1.25,
                      color: '#52525B',
                      marginTop: `${0.2 * scaleFactor}mm`,
                    }}
                  >
                    {item.note}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Bag Summary: Total + Optional Shot Count + Optional Hit Average */}
          <div
            style={{
              marginTop: `${2.1 * scaleFactor * leftScale}mm`,
              paddingTop: `${1.5 * scaleFactor * leftScale}mm`,
              borderTop: '0.3mm solid #18181B',
              display: 'flex',
              flexDirection: 'column',
              gap: `${0.9 * scaleFactor * leftScale}mm`,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
              }}
            >
              <span
                style={{
                  fontSize: `${3.05 * scaleFactor * leftScale}mm`,
                  fontWeight: 700,
                  color: '#18181B',
                }}
              >
                Total Bag
              </span>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: `${3.25 * scaleFactor * leftScale}mm`,
                  fontWeight: 700,
                  color: '#18181B',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {bagMetrics.totalBag}
              </span>
            </div>

            {bagMetrics.numericShots !== null && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontSize: `${2.6 * scaleFactor * leftScale}mm`,
                    fontWeight: 500,
                    color: '#3F3F46',
                  }}
                >
                  Shots Fired
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: `${2.7 * scaleFactor * leftScale}mm`,
                    fontWeight: 600,
                    color: '#27272A',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {bagMetrics.numericShots}
                </span>
              </div>
            )}

            {bagMetrics.shotAverageLabel !== null && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontSize: `${2.6 * scaleFactor * leftScale}mm`,
                    fontWeight: 500,
                    color: '#3F3F46',
                  }}
                >
                  Shot Average
                </span>
                <span
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: `${2.7 * scaleFactor * leftScale}mm`,
                    fontWeight: 600,
                    color: '#27272A',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {bagMetrics.shotAverageLabel}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Unboxed Notes Section (scales down first if long notes would crowd the quarry list) */}
        {hasNotes && (
          <footer
            style={{
              paddingTop: `${1.5 * scaleFactor * Math.min(leftScale, notesScale)}mm`,
              borderTop: '0.25mm solid #D4D4D8',
              flexShrink: 0,
              position: 'relative',
              zIndex: 2,
            }}
          >
            <div
              style={{
                fontSize: `${2.2 * scaleFactor * Math.min(leftScale, notesScale)}mm`,
                fontWeight: 700,
                color: '#18181B',
                marginBottom: `${0.55 * scaleFactor * Math.min(leftScale, notesScale)}mm`,
              }}
            >
              Notes
            </div>
            <div
              style={{
                fontSize: `${2.75 * scaleFactor * Math.min(leftScale, notesScale)}mm`,
                lineHeight: notesScale < 0.85 ? 1.28 : 1.38,
                color: '#18181B',
                fontWeight: 400,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {draft.leftNotes}
            </div>
          </footer>
        )}
      </section>

      {/* RIGHT INSIDE PANEL: Personalized Attendee Roster + Optional Watermark */}
      <section
        style={{
          width: `${spec.panelWidthMm}mm`,
          height: `${spec.panelHeightMm}mm`,
          padding: `${baseMetrics.paddingYMm}mm ${baseMetrics.paddingXMm}mm`,
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {rightWatermarkSrc && (
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: `${4 * scaleFactor}mm`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none',
              zIndex: 0,
            }}
          >
            <img
              src={rightWatermarkSrc}
              alt=""
              style={{
                width: 'auto',
                height: 'auto',
                maxWidth: '86%',
                maxHeight: '86%',
                objectFit: 'contain',
                opacity: draft.rightWatermarkOpacity,
                filter: getWatermarkFilter(draft.rightWatermarkTone),
                ...getWatermarkMaskStyle(draft.rightWatermarkFade),
              }}
            />
          </div>
        )}

        {hasRightHeader && (
          <header
            style={{
              marginBottom: `${2.4 * scaleFactor}mm`,
              paddingBottom: `${1.8 * scaleFactor}mm`,
              borderBottom: '0.25mm solid #E4E4E7',
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              flexShrink: 0,
              position: 'relative',
              zIndex: 2,
            }}
          >
            <h3
              style={{
                fontFamily: titleFontFamily,
                fontSize: `${3.35 * scaleFactor}mm`,
                lineHeight: 1.2,
                fontWeight: 600,
                color: '#18181B',
                margin: 0,
              }}
            >
              {draft.rightHeader}
            </h3>
            {hasNames && (
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: `${2.05 * scaleFactor}mm`,
                  color: '#71717A',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {copy.orderedNames.length}
              </span>
            )}
          </header>
        )}

        {hasNames && (
          <div
            ref={rightListRef}
            style={{
              flex: 1,
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-start',
              overflow: 'hidden',
              position: 'relative',
              zIndex: 2,
            }}
          >
            {topName && (
              <div
                style={{
                  fontSize: `${draft.highlightTopName ? effectiveTopMm : effectiveFontMm}mm`,
                  lineHeight: baseMetrics.lineHeight,
                  fontWeight: draft.highlightTopName ? 700 : 500,
                  color: '#09090B',
                  paddingBottom: draft.highlightTopName
                    ? `${Math.max(0.8, effectiveGapMm * 1.1)}mm`
                    : `${effectiveGapMm}mm`,
                  marginBottom: draft.highlightTopName
                    ? `${Math.max(0.8, effectiveGapMm * 1.1)}mm`
                    : 0,
                  borderBottom: draft.highlightTopName ? '0.25mm solid #D4D4D8' : 'none',
                  wordBreak: 'break-word',
                }}
              >
                {topName}
              </div>
            )}

            <div
              style={
                baseMetrics.useTwoColumns
                  ? {
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      columnGap: `${2.4 * scaleFactor}mm`,
                      rowGap: `${effectiveGapMm}mm`,
                      alignContent: 'start',
                    }
                  : {
                      display: 'flex',
                      flexDirection: 'column',
                      gap: `${effectiveGapMm}mm`,
                    }
              }
            >
              {remainingNames.map((name, idx) => (
                <div
                  key={`${copy.copyNumber}-${idx}-${name}`}
                  style={{
                    fontSize: `${effectiveFontMm}mm`,
                    lineHeight: baseMetrics.lineHeight,
                    fontWeight: 400,
                    color: '#27272A',
                    wordBreak: 'break-word',
                  }}
                >
                  {name}
                </div>
              ))}
            </div>
          </div>
        )}

        {draft.showCopyNumber && hasNames && (
          <div
            style={{
              flexShrink: 0,
              marginTop: `${1.2 * scaleFactor}mm`,
              textAlign: 'right',
              fontFamily: 'var(--font-mono)',
              fontSize: `${1.85 * scaleFactor}mm`,
              color: '#A1A1AA',
              fontVariantNumeric: 'tabular-nums',
              position: 'relative',
              zIndex: 2,
            }}
          >
            {copy.copyNumber} / {totalCopies}
          </div>
        )}
      </section>
    </div>
  );
};

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { GeneratedShootCard, PaperSpec, ShootDayDraft } from '../types/gamebook';
import {
  computeAutoFitNamesLayout,
  computeBagMetrics,
  getWatermarkFilter,
  getWatermarkMaskStyle,
} from '../utils/gamebookLogic';

interface CardSheetProps {
  draft: ShootDayDraft;
  seasonLabel: string;
  spec: PaperSpec;
  card: GeneratedShootCard;
  isPrint?: boolean;
}

export const CardSheet: React.FC<CardSheetProps> = ({
  draft,
  seasonLabel,
  spec,
  card,
  isPrint = false,
}) => {
  const scaleFactor = spec.panelHeightMm / 105;
  const hasNames = card.orderedNames.length > 0;
  const hasGunsHeader = (draft.gunsHeader ?? '').trim().length > 0;

  const baseMetrics = useMemo(
    () => computeAutoFitNamesLayout(card.orderedNames, spec, hasGunsHeader),
    [card.orderedNames, spec, hasGunsHeader]
  );

  const bagMetrics = useMemo(
    () => computeBagMetrics(draft.quarryItems, draft.shotCount, draft.showShotAverage),
    [draft.quarryItems, draft.shotCount, draft.showShotAverage]
  );

  const rightListRef = useRef<HTMLDivElement | null>(null);
  const [overflowScale, setOverflowScale] = useState(1);

  const leftPanelRef = useRef<HTMLElement | null>(null);
  const [notesScale, setNotesScale] = useState(1);
  const [leftScale, setLeftScale] = useState(1);

  const hasNotes = (draft.dayNotes ?? '').trim().length > 0;

  useLayoutEffect(() => {
    setOverflowScale(1);
  }, [card.orderedNames, spec.id, draft.fontStyle, draft.gunsHeader, draft.highlightTopName]);

  useLayoutEffect(() => {
    setNotesScale(1);
    setLeftScale(1);
  }, [
    seasonLabel,
    draft.shootDate,
    draft.dayDetails,
    draft.dayNotes,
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
  }, [overflowScale, card.orderedNames, spec.id]);

  useLayoutEffect(() => {
    const el = leftPanelRef.current;
    if (!el) return;
    if (el.scrollHeight <= el.clientHeight + 1) return;

    if (hasNotes && notesScale > 0.62) {
      setNotesScale((prev) => Math.max(0.62, +(prev - 0.04).toFixed(2)));
      return;
    }

    if (leftScale > 0.68) {
      setLeftScale((prev) => Math.max(0.68, +(prev - 0.04).toFixed(2)));
    }
  }, [notesScale, leftScale, hasNotes, draft.dayNotes, draft.quarryItems, spec.id]);

  const visibleCount = bagMetrics.visibleItems.length;
  const quarryDensity =
    (visibleCount > 7 ? 0.82 : visibleCount > 5 ? 0.9 : 1) * leftScale;

  const cardFontFamily =
    draft.fontStyle === 'editorial' ? 'var(--font-display)' : 'var(--font-sans)';

  const effectiveFontMm = +(baseMetrics.fontSizeMm * overflowScale).toFixed(2);
  const effectiveTopMm = +(baseMetrics.topNameSizeMm * overflowScale).toFixed(2);
  const effectiveGapMm = +(baseMetrics.rowGapMm * overflowScale).toFixed(2);

  const topName = card.orderedNames[0] ?? '';
  const remainingNames = card.orderedNames.slice(1);

  const swapPanes = Boolean(draft.swapPanes);

  const rightWatermarkSrc = draft.useSameWatermarkOnBoth
    ? draft.leftWatermarkDataUrl
    : draft.rightWatermarkDataUrl;

  const infoPanelWatermark = swapPanes
    ? {
        src: rightWatermarkSrc,
        opacity: draft.rightWatermarkOpacity,
        fade: draft.rightWatermarkFade,
        tone: draft.rightWatermarkTone,
      }
    : {
        src: draft.leftWatermarkDataUrl,
        opacity: draft.leftWatermarkOpacity,
        fade: draft.leftWatermarkFade,
        tone: draft.leftWatermarkTone,
      };

  const gunsPanelWatermark = swapPanes
    ? {
        src: draft.leftWatermarkDataUrl,
        opacity: draft.leftWatermarkOpacity,
        fade: draft.leftWatermarkFade,
        tone: draft.leftWatermarkTone,
      }
    : {
        src: rightWatermarkSrc,
        opacity: draft.rightWatermarkOpacity,
        fade: draft.rightWatermarkFade,
        tone: draft.rightWatermarkTone,
      };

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
        fontFamily: cardFontFamily,
        overflow: 'hidden',
      }}
    >
      {/* Unified center fold line guide (applies to both preview and print) */}
      {draft.showFoldLine && (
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

      {/* DAY INFO PANEL (left by default, right when swapped) */}
      <section
        ref={leftPanelRef}
        style={{
          order: swapPanes ? 2 : 1,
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
        {infoPanelWatermark.src && (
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
              src={infoPanelWatermark.src}
              alt=""
              style={{
                width: 'auto',
                height: 'auto',
                maxWidth: '86%',
                maxHeight: '86%',
                objectFit: 'contain',
                opacity: infoPanelWatermark.opacity,
                filter: getWatermarkFilter(infoPanelWatermark.tone),
                ...getWatermarkMaskStyle(infoPanelWatermark.fade),
              }}
            />
          </div>
        )}

        <div style={{ minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 2 }}>
          <header style={{ marginBottom: `${2.0 * scaleFactor * leftScale}mm`, flexShrink: 0 }}>
            {draft.shootDate.trim() && (
              <div
                style={{
                  fontSize: `${2.15 * scaleFactor * leftScale}mm`,
                  lineHeight: 1.25,
                  color: '#52525B',
                  fontWeight: 500,
                  marginBottom: `${0.55 * scaleFactor * leftScale}mm`,
                }}
              >
                {draft.shootDate}
              </div>
            )}
            <h2
              style={{
                fontSize: `${3.85 * scaleFactor * leftScale}mm`,
                lineHeight: 1.15,
                fontWeight: 600,
                color: '#18181B',
                margin: 0,
                letterSpacing: '-0.015em',
              }}
            >
              {seasonLabel.trim()}
            </h2>
            {draft.dayDetails.trim() && (
              <div
                style={{
                  fontSize: `${2.2 * scaleFactor * leftScale}mm`,
                  lineHeight: 1.3,
                  color: '#52525B',
                  marginTop: `${0.55 * scaleFactor * leftScale}mm`,
                }}
              >
                {draft.dayDetails}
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
              {draft.dayNotes}
            </div>
          </footer>
        )}
      </section>

      {/* GUNS PANEL (right by default, left when swapped) */}
      <section
        style={{
          order: swapPanes ? 1 : 2,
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
        {gunsPanelWatermark.src && (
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
              src={gunsPanelWatermark.src}
              alt=""
              style={{
                width: 'auto',
                height: 'auto',
                maxWidth: '86%',
                maxHeight: '86%',
                objectFit: 'contain',
                opacity: gunsPanelWatermark.opacity,
                filter: getWatermarkFilter(gunsPanelWatermark.tone),
                ...getWatermarkMaskStyle(gunsPanelWatermark.fade),
              }}
            />
          </div>
        )}

        {hasGunsHeader && (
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
                fontSize: `${3.35 * scaleFactor}mm`,
                lineHeight: 1.2,
                fontWeight: 600,
                color: '#18181B',
                margin: 0,
              }}
            >
              {draft.gunsHeader}
            </h3>
            {hasNames && (
              <span
                style={{
                  fontSize: `${2.05 * scaleFactor}mm`,
                  color: '#71717A',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {card.orderedNames.length}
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
                  key={`${card.copyNumber}-${idx}-${name}`}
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
      </section>
    </div>
  );
};

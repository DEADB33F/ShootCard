import React, { useLayoutEffect, useRef, useState } from 'react';
import type { GeneratedShootCard, PaperSpec, ShootDayDraft } from '../types/gamebook';
import { CardSheet } from './CardSheet';

interface ScaledCardPreviewProps {
  draft: ShootDayDraft;
  seasonLabel: string;
  spec: PaperSpec;
  card: GeneratedShootCard;
}

const MM_TO_PX = 96 / 25.4;

export const ScaledCardPreview: React.FC<ScaledCardPreviewProps> = ({
  draft,
  seasonLabel,
  spec,
  card,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  const naturalWidthPx = spec.sheetWidthMm * MM_TO_PX;
  const naturalHeightPx = spec.sheetHeightMm * MM_TO_PX;

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        const nextScale = Math.min(1.25, availableWidth / naturalWidthPx);
        setScale(nextScale);
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [naturalWidthPx]);

  const scaledHeightPx = naturalHeightPx * scale;

  return (
    <div ref={containerRef} className="w-full">
      <div
        className="relative mx-auto overflow-hidden rounded-lg border border-zinc-300 bg-white shadow-sm dark:border-zinc-700"
        style={{
          width: `${naturalWidthPx * scale}px`,
          height: `${scaledHeightPx}px`,
        }}
      >
        <div
          style={{
            width: `${naturalWidthPx}px`,
            height: `${naturalHeightPx}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <CardSheet
            draft={draft}
            seasonLabel={seasonLabel}
            spec={spec}
            card={card}
            isPrint={false}
          />
        </div>
      </div>
    </div>
  );
};

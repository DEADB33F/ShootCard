import React from 'react';
import type { GeneratedShootCard, PaperSpec, ShootDayDraft } from '../types/gamebook';
import { CardSheet } from './CardSheet';

interface PrintDeckProps {
  draft: ShootDayDraft;
  seasonLabel: string;
  spec: PaperSpec;
  cardsToPrint: GeneratedShootCard[];
}

export const PrintDeck: React.FC<PrintDeckProps> = ({
  draft,
  seasonLabel,
  spec,
  cardsToPrint,
}) => {
  const pageRule = `@page { size: ${spec.sheetWidthMm}mm ${spec.sheetHeightMm}mm; margin: 0; }`;

  return (
    <div className="print-only-container" aria-hidden="true">
      <style>{pageRule}</style>
      {cardsToPrint.map((card) => (
        <CardSheet
          key={`print-${card.copyNumber}-${card.recipientName}`}
          draft={draft}
          seasonLabel={seasonLabel}
          spec={spec}
          card={card}
          isPrint={true}
        />
      ))}
    </div>
  );
};

import React from 'react';
import type { CardDraft, GeneratedCardCopy, PaperSpec } from '../types/card';
import { CardSheet } from './CardSheet';

interface PrintDeckProps {
  draft: CardDraft;
  spec: PaperSpec;
  copiesToPrint: GeneratedCardCopy[];
  totalCopies: number;
}

export const PrintDeck: React.FC<PrintDeckProps> = ({
  draft,
  spec,
  copiesToPrint,
  totalCopies,
}) => {
  const pageRule = `@page { size: ${spec.sheetWidthMm}mm ${spec.sheetHeightMm}mm; margin: 0; }`;

  return (
    <div className="print-only-container" aria-hidden="true">
      <style>{pageRule}</style>
      {copiesToPrint.map((copy) => (
        <CardSheet
          key={`print-${copy.copyNumber}-${copy.recipientName}`}
          draft={draft}
          spec={spec}
          copy={copy}
          totalCopies={totalCopies}
          isPrint={true}
        />
      ))}
    </div>
  );
};

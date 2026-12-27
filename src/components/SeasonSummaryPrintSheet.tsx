import React from 'react';
import type { SeasonSummaryAppearance, SeasonSummaryReport } from '../types/gamebook';
import {
  formatReturnPercent,
  getWatermarkFilter,
  getWatermarkMaskStyle,
} from '../utils/gamebookLogic';
import { SeasonBagChart } from './SeasonBagChart';

interface SeasonSummaryPrintSheetProps {
  report: SeasonSummaryReport;
  appearance?: SeasonSummaryAppearance;
  regularGuns?: string[];
}

export const SeasonSummaryPrintSheet: React.FC<SeasonSummaryPrintSheetProps> = ({
  report,
  appearance,
  regularGuns = [],
}) => {
  const pageRule = `
    @page { size: A4 portrait; margin: 14mm 13mm; }
    @media print {
      .season-print-sheet thead { display: table-header-group; }
      .season-print-sheet tr { break-inside: avoid; page-break-inside: avoid; }
    }
  `;
  const hasReleased = report.totalReleased !== null;
  const headerImage = appearance?.headerImageDataUrl ?? null;
  const watermarkImage = appearance?.watermarkDataUrl ?? null;

  const resolvedHeaderTitle =
    appearance?.headerTitle?.trim() || report.seasonLabel || 'Season Report';
  const resolvedHeaderSubtitle =
    appearance?.headerSubtitle !== undefined
      ? appearance.headerSubtitle.trim()
      : 'Season Summary';

  const showDetailsColumn = report.days.some((d) => d.dayDetails.trim().length > 0);

  return (
    <div
      className="print-only-container season-print-sheet bg-white text-zinc-900"
      aria-hidden="true"
    >
      <style>{pageRule}</style>

      {watermarkImage && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        >
          <img
            src={watermarkImage}
            alt=""
            referrerPolicy="no-referrer"
            style={{
              width: '132mm',
              maxHeight: '170mm',
              objectFit: 'contain',
              opacity: appearance?.watermarkOpacity ?? 0.12,
              filter: getWatermarkFilter(appearance?.watermarkTone ?? 'color'),
              ...getWatermarkMaskStyle(appearance?.watermarkFade ?? 0),
            }}
          />
        </div>
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 1,
          fontFamily: 'var(--font-sans)',
          width: '100%',
          maxWidth: '184mm',
          margin: '0 auto',
          padding: '4mm 4mm 6mm',
          boxSizing: 'border-box',
        }}
      >
        <header
          style={{
            borderBottom: '1.5px solid #18181B',
            paddingBottom: '10px',
            marginBottom: '14px',
            breakInside: 'avoid',
            textAlign: headerImage ? 'center' : 'left',
          }}
        >
          {headerImage && (
            <img
              src={headerImage}
              alt=""
              referrerPolicy="no-referrer"
              style={{
                display: 'block',
                maxHeight: '26mm',
                maxWidth: '90mm',
                width: 'auto',
                height: 'auto',
                objectFit: 'contain',
                margin: '0 auto 8px',
                filter: getWatermarkFilter(appearance?.headerImageTone ?? 'color'),
              }}
            />
          )}
          <h1
            style={{
              fontSize: '21px',
              fontWeight: 600,
              margin: 0,
              lineHeight: 1.18,
            }}
          >
            {resolvedHeaderTitle}
          </h1>
          {resolvedHeaderSubtitle && (
            <div
              style={{
                fontSize: '12px',
                fontWeight: 500,
                color: '#52525B',
                marginTop: '3px',
              }}
            >
              {resolvedHeaderSubtitle}
            </div>
          )}
          {appearance?.showRegularGunsOnPrint !== false && regularGuns.length > 0 && (
            <div
              style={{
                fontSize: '9.5px',
                fontWeight: 400,
                color: '#52525B',
                marginTop: '6px',
                lineHeight: 1.45,
              }}
            >
              {regularGuns.join('  •  ')}
            </div>
          )}
        </header>

        {/* Key Metrics */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '8px',
            marginBottom: hasReleased ? '8px' : '14px',
            breakInside: 'avoid',
          }}
        >
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '8px 10px' }}>
            <div style={{ fontSize: '9.5px', color: '#52525B' }}>Shoot Days</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
              {report.daysCount}
            </div>
          </div>
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '8px 10px' }}>
            <div style={{ fontSize: '9.5px', color: '#52525B' }}>Total Bag</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
              {report.totalBag}
            </div>
          </div>
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '8px 10px' }}>
            <div style={{ fontSize: '9.5px', color: '#52525B' }}>
              Shots ({report.countedDaysCount}d counted)
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
              {report.countedDaysCount > 0 ? report.totalShotsCounted : '—'}
            </div>
          </div>
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '8px 10px' }}>
            <div style={{ fontSize: '9.5px', color: '#52525B' }}>Season Shot Ratio</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
              {report.seasonRatioLabel ?? '—'}
            </div>
          </div>
        </div>

        {hasReleased && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '8px',
              marginBottom: '14px',
              breakInside: 'avoid',
            }}
          >
            <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '8px 10px' }}>
              <div style={{ fontSize: '9.5px', color: '#52525B' }}>Total Birds Released</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
                {report.totalReleased}
              </div>
            </div>
            <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '8px 10px' }}>
              <div style={{ fontSize: '9.5px', color: '#52525B' }}>Overall Return</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '16px', fontWeight: 700, marginTop: '2px' }}>
                {formatReturnPercent(report.overallReturnPercent) ?? '—'}
                <span style={{ fontSize: '10px', fontWeight: 400, color: '#52525B', marginLeft: '6px' }}>
                  ({report.totalBag} / {report.totalReleased})
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Daily Bag Trend (4+ days) + Quarry Totals */}
        {report.days.length >= 4 ? (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '12px',
              alignItems: 'start',
              marginBottom: '16px',
              breakInside: 'avoid',
              pageBreakInside: 'avoid',
            }}
          >
            <div>
              <h2 style={{ fontSize: '11.5px', fontWeight: 700, margin: '0 0 5px' }}>
                Daily Bag Trend
              </h2>
              <SeasonBagChart days={report.days} isPrint compact />
            </div>

            <div>
              <h2 style={{ fontSize: '11.5px', fontWeight: 700, margin: '0 0 5px' }}>
                Quarry Totals
              </h2>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '10px',
                  border: '1px solid #D4D4D8',
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: '1px solid #18181B',
                      textAlign: 'left',
                      backgroundColor: '#F4F4F5',
                    }}
                  >
                    <th style={{ padding: '5px 6px' }}>Quarry</th>
                    <th style={{ padding: '5px 4px', textAlign: 'right' }}>Days</th>
                    <th style={{ padding: '5px 6px', textAlign: 'right' }}>Shot</th>
                    {hasReleased && (
                      <>
                        <th style={{ padding: '5px 4px', textAlign: 'right' }}>Rel.</th>
                        <th style={{ padding: '5px 6px', textAlign: 'right' }}>Ret.</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {report.quarryTotals.map((q) => (
                    <tr key={q.name} style={{ borderBottom: '1px solid #E4E4E7' }}>
                      <td style={{ padding: '4.5px 6px', fontWeight: 600 }}>{q.name}</td>
                      <td style={{ padding: '4.5px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {q.daysRecorded}
                      </td>
                      <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                        {q.total}
                      </td>
                      {hasReleased && (
                        <>
                          <td style={{ padding: '4.5px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#3F3F46' }}>
                            {q.released !== null ? q.released : '—'}
                          </td>
                          <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                            {formatReturnPercent(q.returnPercent) ?? '—'}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                  {hasReleased && (
                    <tr style={{ borderTop: '1px solid #18181B', fontWeight: 700, backgroundColor: '#F4F4F5' }}>
                      <td style={{ padding: '4.5px 6px' }}>Total</td>
                      <td style={{ padding: '4.5px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {report.daysCount}
                      </td>
                      <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {report.totalBag}
                      </td>
                      <td style={{ padding: '4.5px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {report.totalReleased}
                      </td>
                      <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {formatReturnPercent(report.overallReturnPercent) ?? '—'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div
            style={{
              marginBottom: '16px',
              breakInside: 'avoid',
              pageBreakInside: 'avoid',
            }}
          >
            <h2 style={{ fontSize: '11.5px', fontWeight: 700, margin: '0 0 5px' }}>
              Quarry Totals
            </h2>
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '10px',
                border: '1px solid #D4D4D8',
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: '1px solid #18181B',
                    textAlign: 'left',
                    backgroundColor: '#F4F4F5',
                  }}
                >
                  <th style={{ padding: '5px 8px' }}>Quarry</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right' }}>Days</th>
                  <th style={{ padding: '5px 8px', textAlign: 'right' }}>Shot</th>
                  {hasReleased && (
                    <>
                      <th style={{ padding: '5px 6px', textAlign: 'right' }}>Rel.</th>
                      <th style={{ padding: '5px 8px', textAlign: 'right' }}>Ret.</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {report.quarryTotals.map((q) => (
                  <tr key={q.name} style={{ borderBottom: '1px solid #E4E4E7' }}>
                    <td style={{ padding: '4.5px 8px', fontWeight: 600 }}>{q.name}</td>
                    <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {q.daysRecorded}
                    </td>
                    <td style={{ padding: '4.5px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                      {q.total}
                    </td>
                    {hasReleased && (
                      <>
                        <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: '#3F3F46' }}>
                          {q.released !== null ? q.released : '—'}
                        </td>
                        <td style={{ padding: '4.5px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                          {formatReturnPercent(q.returnPercent) ?? '—'}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
                {hasReleased && (
                  <tr style={{ borderTop: '1px solid #18181B', fontWeight: 700, backgroundColor: '#F4F4F5' }}>
                    <td style={{ padding: '4.5px 8px' }}>Total</td>
                    <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {report.daysCount}
                    </td>
                    <td style={{ padding: '4.5px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {report.totalBag}
                    </td>
                    <td style={{ padding: '4.5px 6px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {report.totalReleased}
                    </td>
                    <td style={{ padding: '4.5px 8px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {formatReturnPercent(report.overallReturnPercent) ?? '—'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Shoot Days Ledger */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #18181B', textAlign: 'left' }}>
              <th style={{ padding: '5px 4px' }}>Date</th>
              {showDetailsColumn && <th style={{ padding: '5px 4px' }}>Details</th>}
              <th style={{ padding: '5px 4px' }}>Bag Breakdown</th>
              <th style={{ padding: '5px 4px', textAlign: 'right' }}>Bag</th>
              <th style={{ padding: '5px 4px', textAlign: 'right' }}>Shots / Avg</th>
            </tr>
          </thead>
          <tbody>
            {report.days.map((day) => (
              <tr key={day.id} style={{ borderBottom: '1px solid #E4E4E7', verticalAlign: 'top' }}>
                <td style={{ padding: '5px 4px', whiteSpace: 'nowrap' }}>{day.shootDate}</td>
                {showDetailsColumn && (
                  <td style={{ padding: '5px 4px' }}>
                    <div style={{ fontWeight: 600 }}>{day.dayDetails || '—'}</div>
                  </td>
                )}
                <td style={{ padding: '5px 4px', color: '#3F3F46' }}>
                  <div>{day.quarrySummary || '—'}</div>
                  {day.notes && (
                    <div style={{ fontSize: '9px', color: '#52525B', marginTop: '1.5px' }}>
                      {day.notes}
                    </div>
                  )}
                </td>
                <td style={{ padding: '5px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {day.totalBag}
                </td>
                <td style={{ padding: '5px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                  {day.shots !== null
                    ? `${day.shots}${day.ratioLabel ? ` (${day.ratioLabel})` : ''}`
                    : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

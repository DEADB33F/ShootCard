import React from 'react';
import type { SeasonSummaryReport } from '../types/card';

interface SeasonSummaryPrintSheetProps {
  report: SeasonSummaryReport;
}

export const SeasonSummaryPrintSheet: React.FC<SeasonSummaryPrintSheetProps> = ({ report }) => {
  const pageRule = `@page { size: A4 portrait; margin: 14mm; }`;

  return (
    <div className="print-only-container bg-white text-zinc-900" aria-hidden="true">
      <style>{pageRule}</style>
      <div style={{ fontFamily: 'var(--font-sans)' }}>
        <header style={{ borderBottom: '1.5px solid #18181B', paddingBottom: '10px', marginBottom: '16px' }}>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '22px',
              fontWeight: 600,
              margin: 0,
            }}
          >
            {report.seasonLabel
              ? report.seasonLabel === 'All Seasons'
                ? 'Shoot Summary — All Seasons'
                : `Season Shoot Summary — ${report.seasonLabel}`
              : 'Season Shoot Summary'}
          </h1>
          <div style={{ fontSize: '11px', color: '#52525B', marginTop: '4px' }}>
            Generated {new Date().toLocaleDateString()} · {report.daysCount}{' '}
            {report.daysCount === 1 ? 'Shoot Day' : 'Shoot Days'}
          </div>
        </header>

        {/* Key Metrics */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: '10px',
            marginBottom: '18px',
          }}
        >
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '10px' }}>
            <div style={{ fontSize: '10px', color: '#52525B' }}>Shoot Days</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
              {report.daysCount}
            </div>
          </div>
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '10px' }}>
            <div style={{ fontSize: '10px', color: '#52525B' }}>Total Bag</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
              {report.totalBag}
            </div>
          </div>
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '10px' }}>
            <div style={{ fontSize: '10px', color: '#52525B' }}>
              Shots ({report.countedDaysCount}d counted)
            </div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
              {report.countedDaysCount > 0 ? report.totalShotsCounted : '—'}
            </div>
          </div>
          <div style={{ border: '1px solid #D4D4D8', borderRadius: '6px', padding: '10px' }}>
            <div style={{ fontSize: '10px', color: '#52525B' }}>Season Shot Ratio</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: '18px', fontWeight: 700, marginTop: '2px' }}>
              {report.seasonRatioLabel ?? '—'}
            </div>
          </div>
        </div>

        {/* Quarry Totals */}
        <h2 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>Quarry Breakdown</h2>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '11px',
            marginBottom: '20px',
          }}
        >
          <thead>
            <tr style={{ borderBottom: '1px solid #18181B', textAlign: 'left' }}>
              <th style={{ padding: '6px 4px' }}>Quarry</th>
              <th style={{ padding: '6px 4px', textAlign: 'right' }}>Days</th>
              <th style={{ padding: '6px 4px', textAlign: 'right' }}>Total Bag</th>
            </tr>
          </thead>
          <tbody>
            {report.quarryTotals.map((q) => (
              <tr key={q.name} style={{ borderBottom: '1px solid #E4E4E7' }}>
                <td style={{ padding: '6px 4px', fontWeight: 600 }}>{q.name}</td>
                <td style={{ padding: '6px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                  {q.daysRecorded}
                </td>
                <td style={{ padding: '6px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {q.total}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Shoot Days Ledger */}
        <h2 style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>Shoot Days Log</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #18181B', textAlign: 'left' }}>
              <th style={{ padding: '6px 4px' }}>Date</th>
              <th style={{ padding: '6px 4px' }}>Shoot</th>
              <th style={{ padding: '6px 4px' }}>Bag Breakdown</th>
              <th style={{ padding: '6px 4px', textAlign: 'right' }}>Bag</th>
              <th style={{ padding: '6px 4px', textAlign: 'right' }}>Shots / Avg</th>
            </tr>
          </thead>
          <tbody>
            {report.days.map((day) => (
              <tr key={day.id} style={{ borderBottom: '1px solid #E4E4E7', verticalAlign: 'top' }}>
                <td style={{ padding: '6px 4px', whiteSpace: 'nowrap' }}>
                  {report.seasonLabel === 'All Seasons' ? `${day.season} · ` : ''}
                  {day.date}
                </td>
                <td style={{ padding: '6px 4px' }}>
                  <div style={{ fontWeight: 600 }}>{day.title}</div>
                  {day.notes && (
                    <div style={{ fontSize: '9.5px', color: '#52525B', marginTop: '2px' }}>
                      {day.notes}
                    </div>
                  )}
                </td>
                <td style={{ padding: '6px 4px', color: '#3F3F46' }}>{day.quarrySummary || '—'}</td>
                <td style={{ padding: '6px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {day.totalBag}
                </td>
                <td style={{ padding: '6px 4px', textAlign: 'right', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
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

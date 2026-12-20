import React, { useMemo, useState } from 'react';
import type { SeasonDayRow } from '../types/card';
import { parseShootDate } from '../utils/cardLogic';

interface SeasonBagChartProps {
  days: SeasonDayRow[];
  isPrint?: boolean;
}

interface ChartPoint {
  day: SeasonDayRow;
  shortLabel: string;
  x: number;
  y: number;
}

function formatShortAxisDate(dateStr: string): string {
  const parsed = parseShootDate(dateStr);
  if (!parsed) {
    return dateStr.length > 8 ? `${dateStr.slice(0, 7)}…` : dateStr;
  }
  return parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function buildNiceTicks(maxValue: number): number[] {
  if (maxValue <= 0) return [0, 10];
  const rawStep = maxValue / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let step: number;
  if (normalized <= 1) step = 1 * magnitude;
  else if (normalized <= 2) step = 2 * magnitude;
  else if (normalized <= 2.5) step = 2.5 * magnitude;
  else if (normalized <= 5) step = 5 * magnitude;
  else step = 10 * magnitude;

  const top = Math.ceil(maxValue / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + 0.0001; v += step) {
    ticks.push(Math.round(v));
  }
  return ticks;
}

export const SeasonBagChart: React.FC<SeasonBagChartProps> = ({ days, isPrint = false }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const sortedDays = useMemo(() => {
    const indexed = days.map((day, idx) => ({
      day,
      idx,
      time: parseShootDate(day.date)?.getTime() ?? null,
    }));
    indexed.sort((a, b) => {
      if (a.time !== null && b.time !== null && a.time !== b.time) {
        return a.time - b.time;
      }
      if (a.time !== null && b.time === null) return -1;
      if (a.time === null && b.time !== null) return 1;
      return a.idx - b.idx;
    });
    return indexed.map((item) => item.day);
  }, [days]);

  const width = isPrint ? 660 : 620;
  const height = isPrint ? 185 : 210;
  const padLeft = 40;
  const padRight = 18;
  const padTop = isPrint ? 22 : 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxBag = sortedDays.reduce((m, d) => Math.max(m, d.totalBag), 0);
  const ticks = buildNiceTicks(maxBag);
  const yMax = ticks[ticks.length - 1] || 10;

  const points: ChartPoint[] = useMemo(() => {
    const count = sortedDays.length;
    return sortedDays.map((day, i) => {
      const x =
        count === 1
          ? padLeft + plotW / 2
          : padLeft + (i / (count - 1)) * plotW;
      const y = padTop + plotH - (day.totalBag / yMax) * plotH;
      return {
        day,
        shortLabel: formatShortAxisDate(day.date),
        x: +x.toFixed(1),
        y: +y.toFixed(1),
      };
    });
  }, [sortedDays, plotW, plotH, padLeft, padTop, yMax]);

  if (sortedDays.length === 0) return null;

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x} ${(padTop + plotH).toFixed(1)} L ${points[0].x} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const maxLabels = isPrint ? 10 : 8;
  const labelStride = Math.max(1, Math.ceil(points.length / maxLabels));
  const showValueLabels = isPrint && points.length <= 16;

  const activePoint = !isPrint && hoveredIdx !== null ? points[hoveredIdx] : null;
  const strokeColor = '#1D4ED8';
  const fillColor = isPrint ? 'rgba(29, 78, 216, 0.08)' : 'rgba(29, 78, 216, 0.1)';

  return (
    <div
      style={
        isPrint
          ? {
              border: '1px solid #D4D4D8',
              borderRadius: '6px',
              padding: '10px 10px 6px',
              breakInside: 'avoid',
              pageBreakInside: 'avoid',
            }
          : undefined
      }
      className={
        isPrint
          ? undefined
          : 'rounded-xl border border-zinc-200 bg-white p-3.5'
      }
    >
      {!isPrint && (
        <div className="mb-2 flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-zinc-600">Total bag per shoot day</span>
          {activePoint ? (
            <span className="font-mono text-[11px] font-semibold text-blue-800 tabular-nums">
              {activePoint.shortLabel} · {activePoint.day.title}: {activePoint.day.totalBag}
              {activePoint.day.ratioLabel ? ` (${activePoint.day.ratioLabel})` : ''}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400">
              {sortedDays.length === 1
                ? 'Save more shoot days to see trends'
                : 'Hover or tap a point for details'}
            </span>
          )}
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className={isPrint ? undefined : 'h-auto w-full'}
        style={isPrint ? { width: '100%', height: 'auto', display: 'block' } : undefined}
        role="img"
        aria-label="Line chart of total bag each day through the season"
      >
        {/* Horizontal Gridlines & Y-Axis Ticks */}
        {ticks.map((tick) => {
          const ty = padTop + plotH - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={ty}
                x2={width - padRight}
                y2={ty}
                stroke={tick === 0 ? '#A1A1AA' : '#E4E4E7'}
                strokeWidth={tick === 0 ? 1 : 0.75}
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 6}
                y={ty + 3.5}
                textAnchor="end"
                fontSize="10"
                fill="#71717A"
                fontFamily="var(--font-mono)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        {areaPath && <path d={areaPath} fill={fillColor} />}

        {/* Trend Line */}
        {points.length >= 2 && (
          <path
            d={linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={isPrint ? 2 : 2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data Points & Labels */}
        {points.map((pt, idx) => {
          const isHovered = !isPrint && hoveredIdx === idx;
          const showAxisLabel =
            idx === 0 || idx === points.length - 1 || idx % labelStride === 0;
          // Prevent penultimate label from colliding with the final label
          const hideForEndCollision =
            idx !== points.length - 1 &&
            idx > points.length - 1 - Math.max(1, Math.floor(labelStride * 0.6)) &&
            points.length > maxLabels;

          return (
            <g
              key={pt.day.id}
              onMouseEnter={isPrint ? undefined : () => setHoveredIdx(idx)}
              onMouseLeave={isPrint ? undefined : () => setHoveredIdx(null)}
              onClick={isPrint ? undefined : () => setHoveredIdx((prev) => (prev === idx ? null : idx))}
              style={isPrint ? undefined : { cursor: 'pointer' }}
            >
              {/* Larger invisible hit target for touch */}
              {!isPrint && (
                <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5.2 : isPrint ? 3.2 : 3.7}
                fill={isHovered ? strokeColor : '#FFFFFF'}
                stroke={strokeColor}
                strokeWidth={isHovered ? 2.5 : 2}
              />
              {(showValueLabels || isHovered) && (
                <text
                  x={pt.x}
                  y={Math.max(11, pt.y - 8)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight={isHovered ? 700 : 600}
                  fill={isHovered ? '#1E3A8A' : '#18181B'}
                  fontFamily="var(--font-mono)"
                >
                  {pt.day.totalBag}
                </text>
              )}
              {showAxisLabel && !hideForEndCollision && (
                <text
                  x={pt.x}
                  y={height - 10}
                  textAnchor={
                    points.length === 1
                      ? 'middle'
                      : idx === 0
                        ? 'start'
                        : idx === points.length - 1
                          ? 'end'
                          : 'middle'
                  }
                  fontSize="9.5"
                  fill="#52525B"
                  fontFamily="var(--font-sans)"
                >
                  {pt.shortLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

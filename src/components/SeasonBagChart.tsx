import React, { useMemo, useState } from 'react';
import type { SeasonDayRow } from '../types/gamebook';
import { parseShootDate } from '../utils/gamebookLogic';

interface SeasonBagChartProps {
  days: SeasonDayRow[];
  isPrint?: boolean;
  compact?: boolean;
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

export const SeasonBagChart: React.FC<SeasonBagChartProps> = ({
  days,
  isPrint = false,
  compact = false,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const sortedDays = useMemo(() => {
    const indexed = days.map((day, idx) => ({
      day,
      idx,
      time: parseShootDate(day.shootDate)?.getTime() ?? null,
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

  const width = compact ? 340 : isPrint ? 660 : 620;
  const height = compact ? 185 : isPrint ? 185 : 210;
  const padLeft = compact ? 32 : 40;
  const padRight = compact ? 12 : 18;
  const padTop = compact ? 20 : isPrint ? 22 : 18;
  const padBottom = compact ? 30 : 34;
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
        shortLabel: formatShortAxisDate(day.shootDate),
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

  const maxLabels = compact ? 5 : isPrint ? 10 : 8;
  const labelStride = Math.max(1, Math.ceil(points.length / maxLabels));
  const showValueLabels = isPrint && points.length <= (compact ? 10 : 16);

  const activePoint = !isPrint && hoveredIdx !== null ? points[hoveredIdx] : null;
  const strokeColor = '#1D4ED8';
  const fillColor = isPrint ? 'rgba(29, 78, 216, 0.08)' : 'rgba(59, 130, 246, 0.14)';

  return (
    <div
      style={
        isPrint
          ? {
              border: '1px solid #D4D4D8',
              borderRadius: '6px',
              padding: compact ? '8px 8px 4px' : '10px 10px 6px',
              breakInside: 'avoid',
              pageBreakInside: 'avoid',
            }
          : undefined
      }
      className={
        isPrint
          ? undefined
          : 'rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900'
      }
    >
      {!isPrint && (
        <div className="mb-2 flex min-h-[20px] flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-zinc-600 dark:text-zinc-400">
            Total bag per shoot day
          </span>
          {activePoint ? (
            <span className="font-mono text-[11px] font-semibold text-blue-800 tabular-nums dark:text-blue-400">
              {activePoint.shortLabel}
              {activePoint.day.dayDetails ? ` · ${activePoint.day.dayDetails}` : ''}:{' '}
              {activePoint.day.totalBag}
              {activePoint.day.ratioLabel ? ` (${activePoint.day.ratioLabel})` : ''}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
              {sortedDays.length === 1
                ? 'Log more shoot days to see trends'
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
        {ticks.map((tick) => {
          const ty = padTop + plotH - (tick / yMax) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={ty}
                x2={width - padRight}
                y2={ty}
                className={
                  isPrint
                    ? undefined
                    : tick === 0
                      ? 'stroke-zinc-400 dark:stroke-zinc-600'
                      : 'stroke-zinc-200 dark:stroke-zinc-800'
                }
                stroke={isPrint ? (tick === 0 ? '#A1A1AA' : '#E4E4E7') : undefined}
                strokeWidth={tick === 0 ? 1 : 0.75}
                strokeDasharray={tick === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 5}
                y={ty + 3.5}
                textAnchor="end"
                fontSize={compact ? '9' : '10'}
                className={isPrint ? undefined : 'fill-zinc-500 dark:fill-zinc-400'}
                fill={isPrint ? '#71717A' : undefined}
                fontFamily="var(--font-mono)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill={fillColor} />}

        {points.length >= 2 && (
          <path
            d={linePath}
            fill="none"
            className={isPrint ? undefined : 'stroke-blue-700 dark:stroke-blue-500'}
            stroke={isPrint ? strokeColor : undefined}
            strokeWidth={isPrint ? 2 : 2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((pt, idx) => {
          const isHovered = !isPrint && hoveredIdx === idx;
          const showAxisLabel =
            idx === 0 || idx === points.length - 1 || idx % labelStride === 0;
          const hideForEndCollision =
            idx !== points.length - 1 &&
            idx > points.length - 1 - Math.max(1, Math.floor(labelStride * 0.6)) &&
            points.length > maxLabels;

          return (
            <g
              key={pt.day.id}
              onMouseEnter={isPrint ? undefined : () => setHoveredIdx(idx)}
              onMouseLeave={isPrint ? undefined : () => setHoveredIdx(null)}
              onClick={
                isPrint ? undefined : () => setHoveredIdx((prev) => (prev === idx ? null : idx))
              }
              style={isPrint ? undefined : { cursor: 'pointer' }}
            >
              {!isPrint && <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 5.2 : compact ? 2.8 : isPrint ? 3.2 : 3.7}
                className={
                  isPrint
                    ? undefined
                    : isHovered
                      ? 'fill-blue-700 stroke-blue-700 dark:fill-blue-500 dark:stroke-blue-400'
                      : 'fill-white stroke-blue-700 dark:fill-zinc-900 dark:stroke-blue-500'
                }
                fill={isPrint ? '#FFFFFF' : undefined}
                stroke={isPrint ? strokeColor : undefined}
                strokeWidth={isHovered ? 2.5 : 2}
              />
              {(showValueLabels || isHovered) && (
                <text
                  x={pt.x}
                  y={Math.max(11, pt.y - 7)}
                  textAnchor="middle"
                  fontSize={compact ? '8.5' : '9.5'}
                  fontWeight={isHovered ? 700 : 600}
                  className={
                    isPrint
                      ? undefined
                      : isHovered
                        ? 'fill-blue-900 dark:fill-blue-300'
                        : 'fill-zinc-900 dark:fill-zinc-100'
                  }
                  fill={isPrint ? '#18181B' : undefined}
                  fontFamily="var(--font-mono)"
                >
                  {pt.day.totalBag}
                </text>
              )}
              {showAxisLabel && !hideForEndCollision && (
                <text
                  x={pt.x}
                  y={height - 9}
                  textAnchor={
                    points.length === 1
                      ? 'middle'
                      : idx === 0
                        ? 'start'
                        : idx === points.length - 1
                          ? 'end'
                          : 'middle'
                  }
                  fontSize={compact ? '8.5' : '9.5'}
                  className={isPrint ? undefined : 'fill-zinc-600 dark:fill-zinc-400'}
                  fill={isPrint ? '#52525B' : undefined}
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

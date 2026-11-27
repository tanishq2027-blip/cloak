import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

export interface SeverityBucket {
  label: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

export interface ConfidencePoint {
  label: string;
  riskIndex: number;
  falsePositives: number;
  accuracy: number;
}

export interface DonutSlice {
  key: string;
  label: string;
  count: number;
  color: string;
}

/**
 * Grouped vertical bar chart showing PII severity distribution across time/scan buckets.
 */
export const SeverityGroupedBarChart: React.FC<{
  buckets: SeverityBucket[];
  timeframe: string;
  onChangeTimeframe: (val: string) => void;
}> = ({ buckets, timeframe, onChangeTimeframe }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const rawMax = Math.max(
    8,
    ...buckets.flatMap((b) => [b.critical, b.high, b.medium, b.low])
  );
  const step = rawMax <= 16 ? 4 : rawMax <= 40 ? 10 : 15;
  const yMax = Math.ceil(rawMax / step) * step;
  const yTicks = [
    0,
    Math.round(yMax * 0.25),
    Math.round(yMax * 0.5),
    Math.round(yMax * 0.75),
    yMax,
  ];

  const chartW = 300;
  const chartH = 176;
  const padLeft = 26;
  const padRight = 8;
  const padTop = 10;
  const padBottom = 20;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const groupWidth = plotW / Math.max(buckets.length, 1);
  const barWidth = Math.min(12, Math.max(6, (groupWidth - 16) / 4));

  const series = [
    { key: 'critical' as const, label: 'Critical', color: '#B9382C' },
    { key: 'high' as const, label: 'High', color: '#C85A32' },
    { key: 'medium' as const, label: 'Medium', color: '#B4690E' },
    { key: 'low' as const, label: 'Low', color: '#3D7A5A' },
  ];

  return (
    <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg p-3.5 flex flex-col justify-between relative h-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] whitespace-nowrap">
          <Lock className="w-3.5 h-3.5 text-[#C85A32]" />
          <span>Entity Severity</span>
        </div>
        <select
          value={timeframe}
          onChange={(e) => onChangeTimeframe(e.target.value)}
          className="text-[11px] font-mono bg-white border border-[#E5E2DC] rounded px-2 py-0.5 text-[#57534E] focus:outline-none focus:border-[#C85A32] cursor-pointer"
        >
          <option value="24h">Last 24h</option>
          <option value="7d">Last 7d</option>
          <option value="all">All runs</option>
        </select>
      </div>

      <div className="relative flex-1 flex items-center">
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48 overflow-visible">
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / yMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartW - padRight}
                  y2={y}
                  stroke="#E5E2DC"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 5}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#57534E] text-[9px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {buckets.map((bucket, idx) => {
            const groupCenterX = padLeft + groupWidth * idx + groupWidth / 2;
            const totalBarsW = series.length * barWidth + (series.length - 1) * 2.5;
            const startX = groupCenterX - totalBarsW / 2;
            const isHovered = hoveredIdx === idx;

            return (
              <g
                key={`${bucket.label}_${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                {isHovered && (
                  <rect
                    x={padLeft + groupWidth * idx + 2}
                    y={padTop}
                    width={groupWidth - 4}
                    height={plotH}
                    rx={4}
                    fill="#E5E2DC"
                    fillOpacity={0.35}
                  />
                )}

                {series.map((s, sIdx) => {
                  const val = bucket[s.key];
                  const barH = Math.max(val > 0 ? 4 : 0, (val / yMax) * plotH);
                  const x = startX + sIdx * (barWidth + 2.5);
                  const y = padTop + plotH - barH;
                  return (
                    <rect
                      key={s.key}
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barH}
                      rx={2}
                      fill={s.color}
                      opacity={hoveredIdx === null || isHovered ? 0.92 : 0.45}
                      className="transition-opacity duration-150"
                    />
                  );
                })}

                <text
                  x={groupCenterX}
                  y={chartH - 4}
                  textAnchor="middle"
                  className="fill-[#57534E] text-[9px] font-mono"
                >
                  {bucket.label}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && buckets[hoveredIdx] && (
          <div
            className={`absolute top-1 ${
              hoveredIdx >= buckets.length / 2 ? 'left-7' : 'right-1'
            } bg-white border border-[#E5E2DC] rounded-md shadow-elevated px-2.5 py-1.5 text-[10px] font-mono z-10 pointer-events-none space-y-0.5`}
          >
            <div className="font-semibold text-[#1C1917] border-b border-[#E5E2DC] pb-0.5 mb-0.5">
              {buckets[hoveredIdx].label}
            </div>
            <div className="text-[#B9382C]">Critical: {buckets[hoveredIdx].critical}</div>
            <div className="text-[#C85A32]">High: {buckets[hoveredIdx].high}</div>
            <div className="text-[#B4690E]">Medium: {buckets[hoveredIdx].medium}</div>
            <div className="text-[#3D7A5A]">Low: {buckets[hoveredIdx].low}</div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 mt-2 pt-2 border-t border-[#E5E2DC] text-[10px] font-mono text-[#57534E]">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
};

/**
 * Multi-series smooth SVG spline chart tracking Risk Index, False Positives, and True Positive Accuracy.
 */
export const ConfidenceLineChart: React.FC<{
  points: ConfidencePoint[];
}> = ({ points }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(points.length > 1 ? 1 : 0);

  const chartW = 300;
  const chartH = 176;
  const padLeft = 26;
  const padRight = 12;
  const padTop = 10;
  const padBottom = 20;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const yMax = 120;
  const yTicks = [0, 30, 60, 90, 120];

  const getCoords = (idx: number, val: number) => {
    const x =
      points.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (points.length - 1)) * plotW;
    const clamped = Math.max(0, Math.min(yMax, val));
    const y = padTop + plotH - (clamped / yMax) * plotH;
    return { x, y };
  };

  const buildSmoothPath = (vals: number[]) => {
    if (vals.length === 0) return '';
    const coords = vals.map((v, i) => getCoords(i, v));
    if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;

    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const midX = (p0.x + p1.x) / 2;
      d += ` C ${midX} ${p0.y}, ${midX} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  };

  const riskPath = buildSmoothPath(points.map((p) => p.riskIndex));
  const fpPath = buildSmoothPath(points.map((p) => p.falsePositives));
  const accPath = buildSmoothPath(points.map((p) => p.accuracy));

  const activeIdx = hoveredIdx !== null && points[hoveredIdx] ? hoveredIdx : 0;
  const activePoint = points[activeIdx];
  const activeX = activePoint ? getCoords(activeIdx, 0).x : padLeft;

  return (
    <div className="bg-[#FAF9F6] border border-[#E5E2DC] rounded-lg p-3.5 flex flex-col justify-between relative h-full">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1917] whitespace-nowrap">
          <ShieldCheck className="w-3.5 h-3.5 text-[#3D7A5A]" />
          <span>Detection Confidence</span>
        </div>
        <span className="text-[10px] font-mono text-[#3D7A5A] bg-[#EDF5F0] px-2 py-0.5 rounded-full border border-[#3D7A5A]/20 whitespace-nowrap">
          Verified
        </span>
      </div>

      <div className="relative flex-1 flex items-center">
        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-48 overflow-visible">
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / yMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={chartW - padRight}
                  y2={y}
                  stroke="#E5E2DC"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 5}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#57534E] text-[9px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {activePoint && (
            <line
              x1={activeX}
              y1={padTop}
              x2={activeX}
              y2={padTop + plotH}
              stroke="#D1CCC2"
              strokeDasharray="2 2"
              strokeWidth={1}
            />
          )}

          <path d={accPath} fill="none" stroke="#3D7A5A" strokeWidth={1.8} />
          <path d={fpPath} fill="none" stroke="#B9382C" strokeWidth={1.8} />
          <path d={riskPath} fill="none" stroke="#C85A32" strokeWidth={1.8} />

          {points.map((pt, idx) => {
            const cAcc = getCoords(idx, pt.accuracy);
            const cFp = getCoords(idx, pt.falsePositives);
            const cRisk = getCoords(idx, pt.riskIndex);
            const isSelected = activeIdx === idx;
            const colWidth = plotW / Math.max(points.length, 1);

            return (
              <g
                key={`${pt.label}_${idx}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                className="cursor-pointer"
              >
                <rect
                  x={cRisk.x - colWidth / 2}
                  y={padTop}
                  width={colWidth}
                  height={plotH}
                  fill="transparent"
                />
                <circle
                  cx={cAcc.x}
                  cy={cAcc.y}
                  r={isSelected ? 3.5 : 2.2}
                  fill="#FFFFFF"
                  stroke="#3D7A5A"
                  strokeWidth={2}
                />
                <circle
                  cx={cFp.x}
                  cy={cFp.y}
                  r={isSelected ? 3.5 : 2.2}
                  fill="#FFFFFF"
                  stroke="#B9382C"
                  strokeWidth={2}
                />
                <circle
                  cx={cRisk.x}
                  cy={cRisk.y}
                  r={isSelected ? 3.5 : 2.2}
                  fill="#FFFFFF"
                  stroke="#C85A32"
                  strokeWidth={2}
                />
                <text
                  x={cRisk.x}
                  y={chartH - 4}
                  textAnchor="middle"
                  className="fill-[#57534E] text-[9px] font-mono"
                >
                  {pt.label}
                </text>
              </g>
            );
          })}
        </svg>

        {activePoint && (
          <div
            className={`absolute top-1 ${
              activeIdx >= points.length / 2 ? 'left-7' : 'right-1'
            } bg-white border border-[#E5E2DC] rounded-md shadow-elevated px-2.5 py-1.5 text-[10px] font-mono z-10 pointer-events-none space-y-0.5`}
          >
            <div className="font-semibold text-[#1C1917] border-b border-[#E5E2DC] pb-0.5 mb-0.5">
              {activePoint.label}
            </div>
            <div className="text-[#C85A32]">Risk Index: {activePoint.riskIndex}</div>
            <div className="text-[#B9382C]">False Positives: {activePoint.falsePositives}%</div>
            <div className="text-[#3D7A5A]">True Positives: {activePoint.accuracy}%</div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 mt-2 pt-2 border-t border-[#E5E2DC] text-[10px] font-mono text-[#57534E]">
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#C85A32]" />
          Risk Index
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#B9382C]" />
          % False Positives
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#3D7A5A]" />
          True Positive Accuracy
        </span>
      </div>
    </div>
  );
};

/**
 * Clean SVG Donut Chart showing PII category distribution.
 */
export const CategoryDonutChart: React.FC<{
  slices: DonutSlice[];
}> = ({ slices }) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const total = slices.reduce((acc, s) => acc + s.count, 0);
  const activeSlice = slices.find((s) => s.key === hoveredKey);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative w-28 h-28 shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          {total === 0 ? (
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke="#E5E2DC"
              strokeWidth="14"
            />
          ) : (
            slices
              .filter((s) => s.count > 0)
              .map((slice) => {
                const percent = slice.count / total;
                const dashLength = percent * circumference;
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += percent;
                const isHovered = hoveredKey === slice.key;

                return (
                  <circle
                    key={slice.key}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke={slice.color}
                    strokeWidth={isHovered ? 16 : 14}
                    strokeDasharray={`${Math.max(0, dashLength - 1.5)} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    onMouseEnter={() => setHoveredKey(slice.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    className="cursor-pointer transition-all duration-150"
                  />
                );
              })
          )}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-base font-mono font-bold text-[#1C1917] leading-none">
            {activeSlice ? activeSlice.count : total}
          </span>
          <span className="text-[9px] font-mono text-[#57534E] mt-0.5 truncate max-w-[54px]">
            {activeSlice ? activeSlice.label : 'Total PII'}
          </span>
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-1 text-xs">
        {slices.slice(0, 6).map((slice) => (
          <div
            key={slice.key}
            onMouseEnter={() => setHoveredKey(slice.key)}
            onMouseLeave={() => setHoveredKey(null)}
            className="flex items-center justify-between gap-2 cursor-pointer hover:bg-[#FAF9F6] px-1.5 py-0.5 rounded transition-colors"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-[#1C1917] truncate text-[11px]">{slice.label}</span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#57534E]">
              {slice.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

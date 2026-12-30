import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp, Calendar, Award, Flame, ArrowRight } from 'lucide-react';
import { useAppStore } from '../../context/AppContext';
import {
  computeDailyInMonthSeries,
  computeMonthlyProgressSeries,
  computeYearlyProgressSeries,
  computeTaskBreakdownStats,
  getOverallLifeStreak,
} from '../../services/lifeTrackerService';
import { LifeTaskIconView } from '../life/LifeTaskIconView';
import type { ProgressChartPoint } from '../../types';

type TimeRangeTab = 'this-month' | 'monthly' | 'yearly';
type MetricFilter = 'combined' | 'life' | 'study';

const METRIC_META: Record<MetricFilter, { label: string; color: string; gradientId: string }> = {
  combined: { label: 'Combined', color: '#6366f1', gradientId: 'smartChartGradCombined' },
  life: { label: 'Life Tracker', color: '#10b981', gradientId: 'smartChartGradLife' },
  study: { label: 'Study OS', color: '#f59e0b', gradientId: 'smartChartGradStudy' },
};

const getPointValue = (pt: ProgressChartPoint, metric: MetricFilter): number => {
  if (metric === 'life') return pt.lifePercentage;
  if (metric === 'study') return pt.studyPercentage;
  return pt.combinedPercentage;
};

export const SmartProgressCharts: React.FC = () => {
  const {
    lifeTasks,
    lifeLogs,
    problems,
    studySessions,
    dailyTargets,
    navigateTo,
  } = useAppStore();

  const [rangeTab, setRangeTab] = useState<TimeRangeTab>('this-month');
  const [metric, setMetric] = useState<MetricFilter>('combined');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const now = useMemo(() => new Date(), []);

  const chartSeries = useMemo(() => {
    if (rangeTab === 'this-month') {
      return computeDailyInMonthSeries(
        lifeTasks,
        lifeLogs,
        problems,
        studySessions,
        dailyTargets,
        now.getFullYear(),
        now.getMonth()
      );
    }
    if (rangeTab === 'monthly') {
      return computeMonthlyProgressSeries(
        lifeTasks,
        lifeLogs,
        problems,
        studySessions,
        dailyTargets,
        12,
        now
      );
    }
    return computeYearlyProgressSeries(
      lifeTasks,
      lifeLogs,
      problems,
      studySessions,
      dailyTargets,
      4,
      now
    );
  }, [rangeTab, lifeTasks, lifeLogs, problems, studySessions, dailyTargets, now]);

  const breakdownDays = rangeTab === 'this-month' ? 30 : rangeTab === 'monthly' ? 90 : 365;
  const habitStats = useMemo(
    () => computeTaskBreakdownStats(lifeTasks, lifeLogs, breakdownDays, now),
    [lifeTasks, lifeLogs, breakdownDays, now]
  );

  const lifeStreak = useMemo(
    () => getOverallLifeStreak(lifeTasks, lifeLogs, now, 'active'),
    [lifeTasks, lifeLogs, now]
  );

  // Summary metrics for the active view
  const summary = useMemo(() => {
    const vals = chartSeries.map((pt) => getPointValue(pt, metric));
    const nonZeroVals = vals.filter((v) => v > 0);
    const average = vals.length > 0
      ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
      : 0;
    const activeTotal = chartSeries.reduce((s, p) => s + p.activeDays, 0);
    const perfectTotal = chartSeries.reduce((s, p) => s + p.perfectDays, 0);

    let bestLabel = '—';
    let bestVal = 0;
    chartSeries.forEach((pt) => {
      const v = getPointValue(pt, metric);
      if (v > bestVal) {
        bestVal = v;
        bestLabel = pt.subLabel || pt.label;
      }
    });

    return {
      average,
      activeTotal,
      perfectTotal,
      bestLabel,
      bestVal,
      hasData: nonZeroVals.length > 0,
    };
  }, [chartSeries, metric]);

  const activeColor = METRIC_META[metric].color;
  const gradId = METRIC_META[metric].gradientId;

  // SVG Layout dimensions (viewBox scaled responsively)
  const svgW = 760;
  const svgH = 220;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const count = Math.max(1, chartSeries.length);
  const stepX = plotW / count;

  // Area line path for 'this-month' view
  const lineAndAreaPaths = useMemo(() => {
    if (chartSeries.length === 0) return { line: '', area: '', coords: [] as Array<{ x: number; y: number; val: number }> };
    const coords = chartSeries.map((pt, i) => {
      const val = Math.min(100, Math.max(0, getPointValue(pt, metric)));
      const x = padL + i * stepX + stepX / 2;
      const y = padT + plotH - (val / 100) * plotH;
      return { x, y, val };
    });

    const line = coords
      .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const baseY = padT + plotH;
    const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`;

    return { line, area, coords };
  }, [chartSeries, metric, stepX, plotH]);

  const hoveredPoint = hoveredIdx !== null ? chartSeries[hoveredIdx] : null;
  const currentMonthTitle = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="smart-progress-card">
      {/* Top Header Row */}
      <div className="smart-progress-header">
        <div>
          <h3 className="smart-progress-title">
            <TrendingUp size={18} color="var(--color-primary)" />
            <span>Smart Progress Analytics</span>
          </h3>
          <p className="smart-progress-subtitle">
            {rangeTab === 'this-month'
              ? `Daily completion trend for ${currentMonthTitle}`
              : rangeTab === 'monthly'
              ? 'Trailing 12-month consistency comparison'
              : 'Year-over-year progress & active day totals'}
          </p>
        </div>

        <div className="smart-progress-controls">
          <div className="tabs-segmented" role="tablist" aria-label="Progress timeframe">
            {(
              [
                { id: 'this-month', label: 'This Month' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'yearly', label: 'Yearly' },
              ] as Array<{ id: TimeRangeTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={rangeTab === tab.id}
                className={`tabs-segmented-item ${rangeTab === tab.id ? 'active' : ''}`}
                onClick={() => {
                  setRangeTab(tab.id);
                  setHoveredIdx(null);
                }}
                style={{ padding: '5px 11px', fontSize: '12px' }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Metric Filter Chips + KPI Strip */}
      <div className="smart-progress-meta-row">
        <div className="smart-metric-chips">
          {(Object.keys(METRIC_META) as MetricFilter[]).map((key) => {
            const meta = METRIC_META[key];
            const selected = metric === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setMetric(key)}
                className={`smart-metric-chip ${selected ? 'active' : ''}`}
                style={
                  selected
                    ? {
                        borderColor: meta.color,
                        backgroundColor: `${meta.color}1a`,
                        color: meta.color,
                      }
                    : undefined
                }
              >
                <span
                  className="smart-metric-dot"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.label}
              </button>
            );
          })}
        </div>

        <div className="smart-kpi-strip">
          <div className="smart-kpi-pill">
            <BarChart3 size={13} color={activeColor} />
            <span>Avg: <strong>{summary.average}%</strong></span>
          </div>
          <div className="smart-kpi-pill">
            <Calendar size={13} color="#38bdf8" />
            <span>Active: <strong>{summary.activeTotal}d</strong></span>
          </div>
          <div className="smart-kpi-pill">
            <Award size={13} color="#10b981" />
            <span>Perfect: <strong>{summary.perfectTotal}d</strong></span>
          </div>
          <div className="smart-kpi-pill">
            <Flame size={13} color="#f97316" />
            <span>Life Streak: <strong>{lifeStreak.currentStreak}d</strong></span>
          </div>
        </div>
      </div>

      {/* Responsive Interactive SVG Chart */}
      <div className="smart-chart-shell">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="smart-chart-svg"
          role="img"
          aria-label="Progress consistency chart"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={activeColor} stopOpacity="0.34" />
              <stop offset="100%" stopColor={activeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = padT + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke={tick === 100 ? activeColor : 'var(--border-subtle)'}
                  strokeOpacity={tick === 100 ? 0.35 : 0.8}
                  strokeDasharray={tick === 100 ? '4 4' : tick === 0 ? undefined : '2 4'}
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--text-muted)"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {rangeTab === 'this-month' ? (
            /* Area + Bar Hybrid for Daily This Month */
            <g>
              {lineAndAreaPaths.coords.map((c, i) => {
                const barW = Math.max(4, stepX * 0.48);
                const isHov = hoveredIdx === i;
                const barH = Math.max(c.val > 0 ? 3 : 0, (c.val / 100) * plotH);
                return (
                  <rect
                    key={i}
                    x={c.x - barW / 2}
                    y={padT + plotH - barH}
                    width={barW}
                    height={barH}
                    rx={3}
                    fill={activeColor}
                    fillOpacity={isHov ? 0.45 : 0.18}
                    style={{ transition: 'all 0.2s ease' }}
                  />
                );
              })}

              {lineAndAreaPaths.area && (
                <path d={lineAndAreaPaths.area} fill={`url(#${gradId})`} />
              )}
              {lineAndAreaPaths.line && (
                <path
                  d={lineAndAreaPaths.line}
                  fill="none"
                  stroke={activeColor}
                  strokeWidth={2.4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {lineAndAreaPaths.coords.map((c, i) => {
                const isHov = hoveredIdx === i;
                return (
                  <g
                    key={i}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={padL + i * stepX}
                      y={padT}
                      width={stepX}
                      height={plotH + 18}
                      fill="transparent"
                    />
                    {(c.val > 0 || isHov) && (
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={isHov ? 5.2 : 2.8}
                        fill={c.val >= 100 ? '#22c55e' : activeColor}
                        stroke="var(--bg-surface)"
                        strokeWidth={isHov ? 2 : 1.2}
                      />
                    )}
                    {/* Sparse X labels so days stay crisp */}
                    {(i === 0 || (i + 1) % 5 === 0 || i === chartSeries.length - 1) && (
                      <text
                        x={c.x}
                        y={svgH - 8}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isHov ? 'var(--text-primary)' : 'var(--text-muted)'}
                        fontWeight={isHov ? 700 : 500}
                      >
                        {chartSeries[i].label}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          ) : (
            /* Rounded Vertical Bar Chart for Monthly (12M) & Yearly */
            <g>
              {chartSeries.map((pt, i) => {
                const val = Math.min(100, Math.max(0, getPointValue(pt, metric)));
                const barW = Math.min(rangeTab === 'yearly' ? 84 : 36, stepX * 0.56);
                const centerX = padL + i * stepX + stepX / 2;
                const barH = Math.max(val > 0 ? 6 : 2, (val / 100) * plotH);
                const y = padT + plotH - barH;
                const isHov = hoveredIdx === i;

                return (
                  <g
                    key={pt.subLabel || pt.label}
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    {/* Hover column backdrop */}
                    <rect
                      x={padL + i * stepX + 2}
                      y={padT}
                      width={Math.max(4, stepX - 4)}
                      height={plotH}
                      rx={6}
                      fill={isHov ? 'var(--bg-subtle)' : 'transparent'}
                      fillOpacity={0.65}
                    />
                    {/* Track */}
                    <rect
                      x={centerX - barW / 2}
                      y={padT}
                      width={barW}
                      height={plotH}
                      rx={7}
                      fill="var(--bg-subtle)"
                      fillOpacity={0.35}
                    />
                    {/* Value Bar */}
                    <rect
                      x={centerX - barW / 2}
                      y={y}
                      width={barW}
                      height={barH}
                      rx={7}
                      fill={val >= 100 ? '#22c55e' : activeColor}
                      fillOpacity={val > 0 ? (isHov ? 1 : 0.85) : 0.2}
                      style={{ transition: 'all 0.25s ease' }}
                    />
                    {(val > 0 || isHov) && (
                      <text
                        x={centerX}
                        y={Math.max(12, y - 5)}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={700}
                        fill="var(--text-primary)"
                      >
                        {val}%
                      </text>
                    )}
                    <text
                      x={centerX}
                      y={svgH - 8}
                      textAnchor="middle"
                      fontSize="11"
                      fill={isHov ? 'var(--text-primary)' : 'var(--text-muted)'}
                      fontWeight={isHov ? 700 : 500}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </svg>

        {/* Interactive Hover Readout Bar */}
        <div className="smart-chart-tooltip-bar">
          {hoveredPoint ? (
            <div className="smart-chart-tooltip-content">
              <strong>{hoveredPoint.subLabel || hoveredPoint.label}</strong>
              <span className="smart-tooltip-sep">•</span>
              <span style={{ color: '#10b981' }}>Life: <strong>{hoveredPoint.lifePercentage}%</strong></span>
              <span style={{ color: '#f59e0b' }}>Study: <strong>{hoveredPoint.studyPercentage}%</strong></span>
              <span style={{ color: '#6366f1' }}>Combined: <strong>{hoveredPoint.combinedPercentage}%</strong></span>
              {hoveredPoint.details && (
                <span style={{ color: 'var(--text-muted)' }}>({hoveredPoint.details})</span>
              )}
            </div>
          ) : summary.hasData ? (
            <span style={{ color: 'var(--text-muted)' }}>
              Best {rangeTab === 'this-month' ? 'day' : rangeTab === 'monthly' ? 'month' : 'year'}:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{summary.bestLabel}</strong> ({summary.bestVal}%).
              Hover any point to inspect exact scores.
            </span>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>
              Start logging your Life Tracker habits and Study sessions to light up your graphs!
            </span>
          )}
        </div>
      </div>

      {/* Per-Habit Consistency Breakdown Bars */}
      {habitStats.length > 0 && (
        <div className="smart-habits-breakdown">
          <div className="smart-habits-breakdown-head">
            <span>
              Habit Consistency (Last {rangeTab === 'this-month' ? '30 Days' : rangeTab === 'monthly' ? '90 Days' : 'Year'})
            </span>
            <button
              type="button"
              onClick={() => navigateTo('life-tracker')}
              className="smart-inline-link"
            >
              <span>Open Life Tracker</span>
              <ArrowRight size={13} />
            </button>
          </div>

          <div className="smart-habits-grid">
            {habitStats.map((st) => (
              <div key={st.task.id} className="smart-habit-stat-row">
                <div className="smart-habit-stat-label">
                  <span
                    className="smart-habit-icon-dot"
                    style={{ backgroundColor: `${st.task.color}20`, color: st.task.color }}
                  >
                    <LifeTaskIconView icon={st.task.icon} size={13} />
                  </span>
                  <span className="smart-habit-name">{st.task.name}</span>
                </div>

                <div className="smart-habit-bar-track">
                  <div
                    className="smart-habit-bar-fill"
                    style={{
                      width: `${st.completionRate}%`,
                      backgroundColor: st.task.color,
                    }}
                  />
                </div>

                <div className="smart-habit-stat-val">
                  <strong>{st.completionRate}%</strong>
                  {st.currentStreak > 0 && (
                    <span className="smart-habit-mini-streak">🔥{st.currentStreak}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

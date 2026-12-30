import { describe, it, expect } from 'vitest';
import {
  DEFAULT_LIFE_TASKS,
  getTaskCompletionPercentage,
  isTaskCompleted,
  formatLifeValue,
  getDailyLifeSummary,
  getTaskStreak,
  getOverallLifeStreak,
  computeDailyInMonthSeries,
  computeMonthlyProgressSeries,
  computeYearlyProgressSeries,
  computeTaskBreakdownStats,
  makeLifeLogId,
} from './lifeTrackerService';
import type { LifeTask, LifeLogEntry, DailyTargetsConfig } from '../types';

const makeLog = (taskId: string, dateStr: string, value: number, completed: boolean): LifeLogEntry => ({
  id: makeLifeLogId(taskId, dateStr),
  taskId,
  dateStr,
  value,
  completed,
  createdAt: `${dateStr}T10:00:00.000Z`,
  updatedAt: `${dateStr}T10:00:00.000Z`,
});

describe('Life Tracker Service', () => {
  const gym = DEFAULT_LIFE_TASKS.find((t) => t.id === 'life-builtin-gym')!;
  const water = DEFAULT_LIFE_TASKS.find((t) => t.id === 'life-builtin-water')!;
  const percentageTask: LifeTask = {
    id: 'custom-pct',
    name: 'Thesis Chapter',
    type: 'percentage',
    category: 'productivity',
    icon: 'book',
    color: '#6366f1',
    order: 4,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  it('seeds built-in Gym, Water, Skincare, and Protein tasks', () => {
    const names = DEFAULT_LIFE_TASKS.map((t) => t.name.toLowerCase());
    expect(names.some((n) => n.includes('gym'))).toBe(true);
    expect(names.some((n) => n.includes('water'))).toBe(true);
    expect(names.some((n) => n.includes('skincare'))).toBe(true);
    expect(names.some((n) => n.includes('protein'))).toBe(true);
  });

  it('calculates completion percentages across boolean, quantity, and percentage tasks', () => {
    expect(getTaskCompletionPercentage(gym, undefined)).toBe(0);
    expect(getTaskCompletionPercentage(gym, makeLog(gym.id, '2026-12-30', 1, true))).toBe(100);

    expect(getTaskCompletionPercentage(water, makeLog(water.id, '2026-12-30', 1.75, false))).toBe(50);
    expect(getTaskCompletionPercentage(water, makeLog(water.id, '2026-12-30', 4, true))).toBe(100);
    expect(isTaskCompleted(water, makeLog(water.id, '2026-12-30', 3.5, true))).toBe(true);
    expect(isTaskCompleted(water, makeLog(water.id, '2026-12-30', 3.0, false))).toBe(false);

    expect(getTaskCompletionPercentage(percentageTask, makeLog(percentageTask.id, '2026-12-30', 75, false))).toBe(75);
    expect(isTaskCompleted(percentageTask, makeLog(percentageTask.id, '2026-12-30', 100, true))).toBe(true);
  });

  it('formats values cleanly for display', () => {
    expect(formatLifeValue(gym, 0)).toBe('Not done');
    expect(formatLifeValue(gym, 1)).toBe('Done');
    expect(formatLifeValue(water, 2.5)).toBe('2.5 / 3.5 L');
    expect(formatLifeValue(percentageTask, 64)).toBe('64%');
  });

  it('computes daily summary and detects 100% completed day', () => {
    const tasks = [gym, water, percentageTask];
    const logs = [
      makeLog(gym.id, '2026-12-30', 1, true),
      makeLog(water.id, '2026-12-30', 3.5, true),
      makeLog(percentageTask.id, '2026-12-30', 100, true),
    ];

    const summary = getDailyLifeSummary(tasks, logs, '2026-12-30');
    expect(summary.totalTasks).toBe(3);
    expect(summary.completedTasks).toBe(3);
    expect(summary.overallPercentage).toBe(100);
    expect(summary.allCompleted).toBe(true);
  });

  it('computes task and overall streaks accurately', () => {
    const tasks = [gym, water];
    const logs = [
      makeLog(gym.id, '2026-12-27', 1, true),
      makeLog(gym.id, '2026-12-28', 1, true),
      makeLog(gym.id, '2026-12-29', 1, true),
      makeLog(gym.id, '2026-12-30', 1, true),
      makeLog(water.id, '2026-12-29', 3.5, true),
      makeLog(water.id, '2026-12-30', 3.5, true),
    ];

    const gymStreak = getTaskStreak(gym, logs, '2026-12-30');
    expect(gymStreak.currentStreak).toBe(4);
    expect(gymStreak.longestStreak).toBe(4);

    const perfectStreak = getOverallLifeStreak(tasks, logs, '2026-12-30', 'perfect');
    expect(perfectStreak.currentStreak).toBe(2);

    const activeStreak = getOverallLifeStreak(tasks, logs, '2026-12-30', 'active');
    expect(activeStreak.currentStreak).toBe(4);
  });

  it('builds daily-in-month, monthly, and yearly chart series', () => {
    const tasks = [gym, water];
    const logs = [
      makeLog(gym.id, '2026-12-30', 1, true),
      makeLog(water.id, '2026-12-30', 3.5, true),
      makeLog(gym.id, '2026-11-15', 1, true),
    ];
    const targets: DailyTargetsConfig = {
      problemsTarget: 2,
      revisionsTarget: 2,
      studyMinutesTarget: 60,
    };
    const refDate = new Date('2026-12-30T12:00:00.000Z');

    const dailySeries = computeDailyInMonthSeries(tasks, logs, [], [], targets, 2026, 11);
    expect(dailySeries.length).toBe(31);
    expect(dailySeries[29].lifePercentage).toBe(100); // Dec 30

    const monthlySeries = computeMonthlyProgressSeries(tasks, logs, [], [], targets, 12, refDate);
    expect(monthlySeries.length).toBe(12);
    expect(monthlySeries[11].label).toBe('Dec');
    expect(monthlySeries[11].activeDays).toBeGreaterThanOrEqual(1);

    const yearlySeries = computeYearlyProgressSeries(tasks, logs, [], [], targets, 4, refDate);
    expect(yearlySeries.length).toBe(4);
    expect(yearlySeries[3].label).toBe('2026');
    expect(yearlySeries[3].activeDays).toBeGreaterThanOrEqual(2);
  });

  it('computes habit breakdown stats over a rolling window', () => {
    const logs = [
      makeLog(gym.id, '2026-12-29', 1, true),
      makeLog(gym.id, '2026-12-30', 1, true),
    ];
    const stats = computeTaskBreakdownStats([gym], logs, 10, '2026-12-30');
    expect(stats.length).toBe(1);
    expect(stats[0].completedDays).toBe(2);
    expect(stats[0].completionRate).toBe(20);
    expect(stats[0].currentStreak).toBe(2);
  });
});

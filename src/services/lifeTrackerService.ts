/**
 * LIFE TRACKER SERVICE
 * Pure calculations for built-in & custom life habits, streaks,
 * daily summaries, and smart monthly/yearly progress analytics.
 */

import type {
  LifeTask,
  LifeLogEntry,
  LifeTaskStatus,
  DailyLifeSummary,
  LifeStreakStats,
  Problem,
  StudySession,
  DailyTargetsConfig,
  ProgressChartPoint,
  HabitBreakdownStat,
} from '../types';
import { normalizeDate, addDays } from './spacedRepetition';
import { DEFAULT_DAILY_TARGETS } from './metricsService';

const BUILT_IN_EPOCH = '2026-01-01T00:00:00.000Z';

export const DEFAULT_LIFE_TASKS: LifeTask[] = [
  {
    id: 'life-builtin-gym',
    name: 'Gym Workout',
    type: 'boolean',
    category: 'fitness',
    icon: 'dumbbell',
    color: '#f97316',
    isBuiltIn: true,
    order: 0,
    createdAt: BUILT_IN_EPOCH,
    updatedAt: BUILT_IN_EPOCH,
  },
  {
    id: 'life-builtin-water',
    name: 'Water Intake',
    type: 'quantity',
    category: 'nutrition',
    icon: 'droplets',
    color: '#0ea5e9',
    targetValue: 3.5,
    unit: 'L',
    step: 0.25,
    isBuiltIn: true,
    order: 1,
    createdAt: BUILT_IN_EPOCH,
    updatedAt: BUILT_IN_EPOCH,
  },
  {
    id: 'life-builtin-skincare',
    name: 'Skincare Routine',
    type: 'boolean',
    category: 'self-care',
    icon: 'sparkles',
    color: '#ec4899',
    isBuiltIn: true,
    order: 2,
    createdAt: BUILT_IN_EPOCH,
    updatedAt: BUILT_IN_EPOCH,
  },
  {
    id: 'life-builtin-protein',
    name: 'Protein Intake',
    type: 'quantity',
    category: 'nutrition',
    icon: 'beef',
    color: '#10b981',
    targetValue: 120,
    unit: 'g',
    step: 10,
    isBuiltIn: true,
    order: 3,
    createdAt: BUILT_IN_EPOCH,
    updatedAt: BUILT_IN_EPOCH,
  },
];

export const LIFE_TASK_COLORS = [
  '#f97316', // orange
  '#0ea5e9', // sky
  '#10b981', // emerald
  '#ec4899', // pink
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#f59e0b', // amber
  '#ef4444', // red
  '#14b8a6', // teal
  '#84cc16', // lime
];

export const LIFE_TASK_CATEGORY_LABELS: Record<LifeTask['category'], string> = {
  fitness: 'Fitness',
  nutrition: 'Nutrition',
  'self-care': 'Self-Care',
  productivity: 'Productivity',
  custom: 'Custom',
};

export function makeLifeLogId(taskId: string, dateStr: string): string {
  return `${taskId}_${dateStr}`;
}

export function getActiveLifeTasks(tasks: LifeTask[]): LifeTask[] {
  return [...tasks]
    .filter((t) => !t.isArchived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt.localeCompare(b.createdAt));
}

export function getTaskCompletionPercentage(task: LifeTask, entry?: LifeLogEntry): number {
  const val = entry?.value ?? 0;
  if (val <= 0) return 0;

  if (task.type === 'boolean') {
    return val >= 1 || entry?.completed ? 100 : 0;
  }

  if (task.type === 'percentage') {
    return Math.min(100, Math.max(0, Math.round(val)));
  }

  // quantity
  const target = Math.max(0.0001, task.targetValue || 1);
  return Math.min(100, Math.max(0, Math.round((val / target) * 100)));
}

export function isTaskCompleted(task: LifeTask, entry?: LifeLogEntry): boolean {
  if (!entry) return false;
  if (task.type === 'boolean') {
    return entry.value >= 1 || Boolean(entry.completed);
  }
  if (task.type === 'percentage') {
    return entry.value >= 100;
  }
  const target = task.targetValue || 1;
  return entry.value >= target;
}

export function formatNumberClean(val: number): string {
  if (Number.isInteger(val)) return String(val);
  return Number(val.toFixed(2)).toString();
}

export function formatLifeValue(task: LifeTask, value: number): string {
  if (task.type === 'boolean') {
    return value >= 1 ? 'Done' : 'Not done';
  }
  if (task.type === 'percentage') {
    return `${Math.min(100, Math.max(0, Math.round(value)))}%`;
  }
  const target = task.targetValue ?? 1;
  const unit = task.unit ? ` ${task.unit}` : '';
  return `${formatNumberClean(value)} / ${formatNumberClean(target)}${unit}`;
}

export function buildLogIndex(logs: LifeLogEntry[]): Map<string, LifeLogEntry> {
  const map = new Map<string, LifeLogEntry>();
  logs.forEach((log) => {
    map.set(makeLifeLogId(log.taskId, log.dateStr), log);
  });
  return map;
}

export function getDailyLifeSummary(
  tasks: LifeTask[],
  logs: LifeLogEntry[],
  dateStrInput?: string | Date
): DailyLifeSummary {
  const dateStr = normalizeDate(dateStrInput);
  const activeTasks = getActiveLifeTasks(tasks);
  const logIndex = buildLogIndex(logs);

  const taskStatuses: LifeTaskStatus[] = activeTasks.map((task) => {
    const entry = logIndex.get(makeLifeLogId(task.id, dateStr));
    const value = entry?.value ?? 0;
    const percentage = getTaskCompletionPercentage(task, entry);
    const completed = isTaskCompleted(task, entry);
    return { task, entry, value, percentage, completed };
  });

  const totalTasks = taskStatuses.length;
  const completedTasks = taskStatuses.filter((s) => s.completed).length;
  const overallPercentage =
    totalTasks > 0
      ? Math.round(taskStatuses.reduce((sum, s) => sum + s.percentage, 0) / totalTasks)
      : 0;

  return {
    dateStr,
    totalTasks,
    completedTasks,
    overallPercentage,
    taskStatuses,
    allCompleted: totalTasks > 0 && completedTasks === totalTasks,
  };
}

export function getTaskStreak(
  task: LifeTask,
  logs: LifeLogEntry[],
  referenceDateInput?: string | Date
): LifeStreakStats {
  const refStr = normalizeDate(referenceDateInput);
  const completedDates = new Set<string>();

  logs.forEach((log) => {
    if (log.taskId === task.id && isTaskCompleted(task, log)) {
      completedDates.add(log.dateStr);
    }
  });

  if (completedDates.size === 0) {
    return { currentStreak: 0, longestStreak: 0, totalCompletedDays: 0 };
  }

  // Current streak: count consecutive days ending today or yesterday
  let currentStreak = 0;
  let cursor = completedDates.has(refStr) ? refStr : addDays(refStr, -1);
  while (completedDates.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  // Longest streak
  const sortedDates = Array.from(completedDates).sort();
  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < sortedDates.length; i++) {
    if (addDays(sortedDates[i - 1], 1) === sortedDates[i]) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalCompletedDays: completedDates.size,
  };
}

export function getOverallLifeStreak(
  tasks: LifeTask[],
  logs: LifeLogEntry[],
  referenceDateInput?: string | Date,
  mode: 'active' | 'perfect' = 'active'
): LifeStreakStats {
  const activeTasks = getActiveLifeTasks(tasks);
  if (activeTasks.length === 0) {
    return { currentStreak: 0, longestStreak: 0, totalCompletedDays: 0 };
  }

  const refStr = normalizeDate(referenceDateInput);
  const dateSet = new Set<string>();
  logs.forEach((l) => dateSet.add(l.dateStr));
  const logIndex = buildLogIndex(logs);

  const qualifyingDates = new Set<string>();
  dateSet.forEach((dateStr) => {
    let completedCount = 0;
    activeTasks.forEach((task) => {
      if (isTaskCompleted(task, logIndex.get(makeLifeLogId(task.id, dateStr)))) {
        completedCount++;
      }
    });
    if (mode === 'perfect' ? completedCount === activeTasks.length : completedCount > 0) {
      qualifyingDates.add(dateStr);
    }
  });

  if (qualifyingDates.size === 0) {
    return { currentStreak: 0, longestStreak: 0, totalCompletedDays: 0 };
  }

  let currentStreak = 0;
  let cursor = qualifyingDates.has(refStr) ? refStr : addDays(refStr, -1);
  while (qualifyingDates.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  const sorted = Array.from(qualifyingDates).sort();
  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (addDays(sorted[i - 1], 1) === sorted[i]) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  return {
    currentStreak,
    longestStreak,
    totalCompletedDays: qualifyingDates.size,
  };
}

/**
 * Helper: build a quick date->studyPercentage map.
 */
function buildStudyPercentageByDate(
  problems: Problem[],
  studySessions: StudySession[],
  targets: DailyTargetsConfig
): Map<string, number> {
  const problemsByDate = new Map<string, number>();
  problems.forEach((p) => {
    if (p.solvedAt) {
      const d = normalizeDate(p.solvedAt);
      problemsByDate.set(d, (problemsByDate.get(d) || 0) + 1);
    }
  });

  const revisionsByDate = new Map<string, number>();
  problems.forEach((p) => {
    (p.reviewHistory || []).forEach((r) => {
      if (r.reviewedAt) {
        const d = normalizeDate(r.reviewedAt);
        revisionsByDate.set(d, (revisionsByDate.get(d) || 0) + 1);
      }
    });
  });

  const studySecByDate = new Map<string, number>();
  studySessions.forEach((s) => {
    const sec = s.focusSeconds || (s as { durationSeconds?: number }).durationSeconds || 0;
    studySecByDate.set(s.dateStr, (studySecByDate.get(s.dateStr) || 0) + sec);
  });

  const allDates = new Set<string>([
    ...problemsByDate.keys(),
    ...revisionsByDate.keys(),
    ...studySecByDate.keys(),
  ]);

  const probTarget = Math.max(1, targets.problemsTarget || 1);
  const revTarget = Math.max(1, targets.revisionsTarget || 1);
  const stdTarget = Math.max(60, (targets.studyMinutesTarget || 1) * 60);

  const result = new Map<string, number>();
  allDates.forEach((dateStr) => {
    const pPct = Math.min(100, ((problemsByDate.get(dateStr) || 0) / probTarget) * 100);
    const rPct = Math.min(100, ((revisionsByDate.get(dateStr) || 0) / revTarget) * 100);
    const sPct = Math.min(100, ((studySecByDate.get(dateStr) || 0) / stdTarget) * 100);
    result.set(dateStr, Math.min(100, Math.round((pPct + rPct + sPct) / 3)));
  });

  return result;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

function combineDayScores(lifePct: number, studyPct: number, hasLifeTasks: boolean): number {
  if (!hasLifeTasks) return studyPct;
  return Math.round((lifePct + studyPct) / 2);
}

/**
 * Computes day-by-day progress for a given calendar month (e.g. 1..31).
 */
export function computeDailyInMonthSeries(
  tasks: LifeTask[],
  logs: LifeLogEntry[],
  problems: Problem[],
  studySessions: StudySession[],
  targets: DailyTargetsConfig = DEFAULT_DAILY_TARGETS,
  year: number,
  monthIndex0: number
): ProgressChartPoint[] {
  const activeTasks = getActiveLifeTasks(tasks);
  const hasLifeTasks = activeTasks.length > 0;
  const logIndex = buildLogIndex(logs);
  const studyMap = buildStudyPercentageByDate(problems, studySessions, targets);
  const totalDays = daysInMonth(year, monthIndex0);
  const points: ProgressChartPoint[] = [];

  for (let day = 1; day <= totalDays; day++) {
    const dateStr = `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
    let lifeSum = 0;
    let completedCount = 0;

    if (hasLifeTasks) {
      activeTasks.forEach((task) => {
        const entry = logIndex.get(makeLifeLogId(task.id, dateStr));
        lifeSum += getTaskCompletionPercentage(task, entry);
        if (isTaskCompleted(task, entry)) completedCount++;
      });
    }

    const lifePct = hasLifeTasks ? Math.round(lifeSum / activeTasks.length) : 0;
    const studyPct = studyMap.get(dateStr) || 0;
    const combinedPct = combineDayScores(lifePct, studyPct, hasLifeTasks);

    const detailParts: string[] = [];
    if (hasLifeTasks) detailParts.push(`Life: ${completedCount}/${activeTasks.length} (${lifePct}%)`);
    detailParts.push(`Study: ${studyPct}%`);

    points.push({
      label: String(day),
      subLabel: `${MONTHS_SHORT[monthIndex0]} ${day}`,
      lifePercentage: lifePct,
      studyPercentage: studyPct,
      combinedPercentage: combinedPct,
      activeDays: lifePct > 0 || studyPct > 0 ? 1 : 0,
      perfectDays: combinedPct >= 100 ? 1 : 0,
      totalDays: 1,
      details: detailParts.join(' · '),
    });
  }

  return points;
}

/**
 * Computes monthly averages across the trailing 12 months ending on referenceDate's month.
 */
export function computeMonthlyProgressSeries(
  tasks: LifeTask[],
  logs: LifeLogEntry[],
  problems: Problem[],
  studySessions: StudySession[],
  targets: DailyTargetsConfig = DEFAULT_DAILY_TARGETS,
  monthsCount: number = 12,
  referenceDate: Date = new Date()
): ProgressChartPoint[] {
  const activeTasks = getActiveLifeTasks(tasks);
  const hasLifeTasks = activeTasks.length > 0;
  const logIndex = buildLogIndex(logs);
  const studyMap = buildStudyPercentageByDate(problems, studySessions, targets);
  const todayStr = normalizeDate(referenceDate);

  const points: ProgressChartPoint[] = [];

  for (let offset = monthsCount - 1; offset >= 0; offset--) {
    const dt = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - offset, 1);
    const y = dt.getFullYear();
    const m = dt.getMonth();
    const dim = daysInMonth(y, m);

    let countedDays = 0;
    let lifeTotal = 0;
    let studyTotal = 0;
    let combinedTotal = 0;
    let activeDays = 0;
    let perfectDays = 0;

    for (let day = 1; day <= dim; day++) {
      const dateStr = `${y}-${pad2(m + 1)}-${pad2(day)}`;
      // For the current month, only average days elapsed so far so progress isn't unfairly diluted
      if (offset === 0 && dateStr > todayStr) break;

      countedDays++;
      let lifeSum = 0;
      if (hasLifeTasks) {
        activeTasks.forEach((task) => {
          lifeSum += getTaskCompletionPercentage(task, logIndex.get(makeLifeLogId(task.id, dateStr)));
        });
      }
      const lifePct = hasLifeTasks ? Math.round(lifeSum / activeTasks.length) : 0;
      const studyPct = studyMap.get(dateStr) || 0;
      const combinedPct = combineDayScores(lifePct, studyPct, hasLifeTasks);

      lifeTotal += lifePct;
      studyTotal += studyPct;
      combinedTotal += combinedPct;
      if (lifePct > 0 || studyPct > 0) activeDays++;
      if (combinedPct >= 100) perfectDays++;
    }

    const denom = Math.max(1, countedDays);
    const lifeAvg = Math.round(lifeTotal / denom);
    const studyAvg = Math.round(studyTotal / denom);
    const combinedAvg = Math.round(combinedTotal / denom);

    points.push({
      label: MONTHS_SHORT[m],
      subLabel: `${MONTHS_SHORT[m]} ${y}`,
      lifePercentage: lifeAvg,
      studyPercentage: studyAvg,
      combinedPercentage: combinedAvg,
      activeDays,
      perfectDays,
      totalDays: countedDays,
      details: `${activeDays} active day${activeDays === 1 ? '' : 's'} · ${perfectDays} perfect`,
    });
  }

  return points;
}

/**
 * Computes yearly progress summary series (up to `yearsCount` years ending in referenceDate's year).
 */
export function computeYearlyProgressSeries(
  tasks: LifeTask[],
  logs: LifeLogEntry[],
  problems: Problem[],
  studySessions: StudySession[],
  targets: DailyTargetsConfig = DEFAULT_DAILY_TARGETS,
  yearsCount: number = 4,
  referenceDate: Date = new Date()
): ProgressChartPoint[] {
  const activeTasks = getActiveLifeTasks(tasks);
  const hasLifeTasks = activeTasks.length > 0;
  const logIndex = buildLogIndex(logs);
  const studyMap = buildStudyPercentageByDate(problems, studySessions, targets);
  const todayStr = normalizeDate(referenceDate);
  const currentYear = referenceDate.getFullYear();

  const points: ProgressChartPoint[] = [];

  for (let y = currentYear - (yearsCount - 1); y <= currentYear; y++) {
    let cursor = `${y}-01-01`;
    const endDate = y === currentYear ? todayStr : `${y}-12-31`;

    let totalDays = 0;
    let lifeTotal = 0;
    let studyTotal = 0;
    let combinedTotal = 0;
    let activeDays = 0;
    let perfectDays = 0;

    while (cursor <= endDate) {
      totalDays++;
      let lifeSum = 0;
      if (hasLifeTasks) {
        activeTasks.forEach((task) => {
          lifeSum += getTaskCompletionPercentage(task, logIndex.get(makeLifeLogId(task.id, cursor)));
        });
      }
      const lifePct = hasLifeTasks ? Math.round(lifeSum / activeTasks.length) : 0;
      const studyPct = studyMap.get(cursor) || 0;
      const combinedPct = combineDayScores(lifePct, studyPct, hasLifeTasks);

      lifeTotal += lifePct;
      studyTotal += studyPct;
      combinedTotal += combinedPct;
      if (lifePct > 0 || studyPct > 0) activeDays++;
      if (combinedPct >= 100) perfectDays++;

      cursor = addDays(cursor, 1);
    }

    const denom = Math.max(1, totalDays);
    points.push({
      label: String(y),
      subLabel: `Year ${y}`,
      lifePercentage: Math.round(lifeTotal / denom),
      studyPercentage: Math.round(studyTotal / denom),
      combinedPercentage: Math.round(combinedTotal / denom),
      activeDays,
      perfectDays,
      totalDays,
      details: `${activeDays}/${totalDays} active days · ${perfectDays} perfect`,
    });
  }

  return points;
}

/**
 * Per-habit consistency breakdown over the past N days ending on referenceDate.
 */
export function computeTaskBreakdownStats(
  tasks: LifeTask[],
  logs: LifeLogEntry[],
  daysCount: number = 30,
  referenceDateInput?: string | Date
): HabitBreakdownStat[] {
  const activeTasks = getActiveLifeTasks(tasks);
  const refStr = normalizeDate(referenceDateInput);
  const startStr = addDays(refStr, -(daysCount - 1));
  const logIndex = buildLogIndex(logs);

  return activeTasks.map((task) => {
    let pctSum = 0;
    let valueSum = 0;
    let completedDays = 0;

    for (let i = 0; i < daysCount; i++) {
      const d = addDays(startStr, i);
      const entry = logIndex.get(makeLifeLogId(task.id, d));
      pctSum += getTaskCompletionPercentage(task, entry);
      valueSum += entry?.value ?? 0;
      if (isTaskCompleted(task, entry)) completedDays++;
    }

    const streak = getTaskStreak(task, logs, refStr);

    return {
      task,
      completionRate: Math.round(pctSum / Math.max(1, daysCount)),
      completedDays,
      totalDays: daysCount,
      averageValue: Number((valueSum / Math.max(1, daysCount)).toFixed(2)),
      currentStreak: streak.currentStreak,
    };
  });
}

/**
 * Returns the last N days of completion statuses for a single task (oldest -> newest).
 */
export function getRecentTaskHistory(
  task: LifeTask,
  logs: LifeLogEntry[],
  daysCount: number = 7,
  referenceDateInput?: string | Date
): Array<{ dateStr: string; completed: boolean; percentage: number }> {
  const refStr = normalizeDate(referenceDateInput);
  const startStr = addDays(refStr, -(daysCount - 1));
  const logIndex = buildLogIndex(logs);
  const result: Array<{ dateStr: string; completed: boolean; percentage: number }> = [];

  for (let i = 0; i < daysCount; i++) {
    const dateStr = addDays(startStr, i);
    const entry = logIndex.get(makeLifeLogId(task.id, dateStr));
    result.push({
      dateStr,
      completed: isTaskCompleted(task, entry),
      percentage: getTaskCompletionPercentage(task, entry),
    });
  }

  return result;
}

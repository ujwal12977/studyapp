import React, { useMemo, useState } from 'react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Check,
  Flame,
  Trophy,
  Pencil,
  Trash2,
  Volume2,
  VolumeX,
  Sparkles,
  Minus,
  Calendar,
} from 'lucide-react';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { ConfirmationDialog } from '../components/ui/ConfirmationDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { useAppStore } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useReward } from '../context/RewardContext';
import { LifeTaskIconView } from '../components/life/LifeTaskIconView';
import { LifeTaskModal, type LifeTaskFormData } from '../components/life/LifeTaskModal';
import {
  getDailyLifeSummary,
  getOverallLifeStreak,
  getTaskStreak,
  getRecentTaskHistory,
  computeTaskBreakdownStats,
  formatLifeValue,
  formatNumberClean,
  LIFE_TASK_CATEGORY_LABELS,
} from '../services/lifeTrackerService';
import { normalizeDate, addDays } from '../services/spacedRepetition';
import type { LifeTask, LifeTaskCategory } from '../types';

export const LifeTrackerPage: React.FC = () => {
  const {
    lifeTasks,
    lifeLogs,
    addLifeTask,
    updateLifeTask,
    deleteLifeTask,
    setLifeLogValue,
  } = useAppStore();

  const { showToast } = useToast();
  const { triggerReward, soundEnabled, toggleSound } = useReward();

  const todayStr = useMemo(() => normalizeDate(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [categoryFilter, setCategoryFilter] = useState<'all' | LifeTaskCategory>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<LifeTask | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<LifeTask | null>(null);
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);

  const summary = useMemo(
    () => getDailyLifeSummary(lifeTasks, lifeLogs, selectedDate),
    [lifeTasks, lifeLogs, selectedDate]
  );

  const activeStreak = useMemo(
    () => getOverallLifeStreak(lifeTasks, lifeLogs, todayStr, 'active'),
    [lifeTasks, lifeLogs, todayStr]
  );

  const perfectStreak = useMemo(
    () => getOverallLifeStreak(lifeTasks, lifeLogs, todayStr, 'perfect'),
    [lifeTasks, lifeLogs, todayStr]
  );

  const monthlyStats = useMemo(
    () => computeTaskBreakdownStats(lifeTasks, lifeLogs, 30, selectedDate),
    [lifeTasks, lifeLogs, selectedDate]
  );

  const filteredStatuses = useMemo(() => {
    if (categoryFilter === 'all') return summary.taskStatuses;
    return summary.taskStatuses.filter((s) => s.task.category === categoryFilter);
  }, [summary.taskStatuses, categoryFilter]);

  const isToday = selectedDate === todayStr;

  const displaySelectedDate = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDate]);

  const pulseCardAndReward = (
    task: LifeTask,
    wasCompleted: boolean,
    nowCompleted: boolean,
    event?: React.MouseEvent<HTMLElement>
  ) => {
    if (wasCompleted || !nowCompleted) return;

    setJustCompletedId(task.id);
    setTimeout(() => {
      setJustCompletedId((cur) => (cur === task.id ? null : cur));
    }, 650);

    const rect = event?.currentTarget?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : undefined;
    const y = rect ? rect.top + rect.height / 2 : undefined;

    // Check if completing this task finishes ALL tasks for the day!
    const willCompleteAll =
      summary.totalTasks > 0 &&
      summary.completedTasks + 1 >= summary.totalTasks;

    if (willCompleteAll) {
      triggerReward({
        title: 'PERFECT DAY ACHIEVED! 🏆',
        subtitle: `All ${summary.totalTasks} life goals completed for ${isToday ? 'today' : displaySelectedDate}!`,
        color: '#22c55e',
        intensity: 'major',
      });
    } else {
      triggerReward({
        title: `${task.name} complete!`,
        subtitle: `${summary.completedTasks + 1} / ${summary.totalTasks} done today — keep going!`,
        color: task.color,
        intensity: 'normal',
        x,
        y,
      });
    }
  };

  const handleToggleBoolean = (
    task: LifeTask,
    currentlyDone: boolean,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    const nextVal = currentlyDone ? 0 : 1;
    setLifeLogValue(task.id, selectedDate, nextVal);
    pulseCardAndReward(task, currentlyDone, !currentlyDone, e);
  };

  const handleUpdateQuantity = (
    task: LifeTask,
    rawNext: number,
    prevCompleted: boolean,
    e?: React.MouseEvent<HTMLElement>
  ) => {
    const clamped = Math.max(0, Number(rawNext.toFixed(2)));
    const target = task.targetValue || 1;
    const nowCompleted = clamped >= target;
    setLifeLogValue(task.id, selectedDate, clamped);
    pulseCardAndReward(task, prevCompleted, nowCompleted, e);
  };

  const handleUpdatePercentage = (
    task: LifeTask,
    rawNext: number,
    prevCompleted: boolean,
    e?: React.MouseEvent<HTMLElement>
  ) => {
    const clamped = Math.min(100, Math.max(0, Math.round(rawNext)));
    const nowCompleted = clamped >= 100;
    setLifeLogValue(task.id, selectedDate, clamped);
    pulseCardAndReward(task, prevCompleted, nowCompleted, e);
  };

  const handleSaveTaskModal = (data: LifeTaskFormData) => {
    if (editingTask) {
      updateLifeTask(editingTask.id, data);
      showToast('Task Updated', `"${data.name}" has been updated.`, 'success');
    } else {
      addLifeTask(data);
      showToast('Custom Task Added', `"${data.name}" is now ready to track daily.`, 'success');
    }
    setEditingTask(null);
  };

  const handleConfirmDelete = () => {
    if (!taskToDelete) return;
    deleteLifeTask(taskToDelete.id);
    showToast('Task Removed', `"${taskToDelete.name}" was deleted.`, 'info');
    setTaskToDelete(null);
  };

  // Circular hero ring
  const radius = 50;
  const stroke = 9;
  const normR = radius - stroke / 2;
  const circ = normR * 2 * Math.PI;
  const dashOffset = circ - (Math.min(100, Math.max(0, summary.overallPercentage)) / 100) * circ;

  return (
    <div className="animate-fade-in life-page-container">
      <PageHeader
        title="Life Tracker"
        description="Track gym, water, skincare, protein, and your own custom daily goals with streaks & rewards."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`life-sound-btn ${soundEnabled ? 'active' : ''}`}
              onClick={toggleSound}
              title={soundEnabled ? 'Mute reward chime' : 'Enable reward chime'}
              aria-label={soundEnabled ? 'Mute reward chime' : 'Enable reward chime'}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            <Button
              variant="primary"
              size="sm"
              iconLeft={<Plus size={15} />}
              onClick={() => {
                setEditingTask(null);
                setIsModalOpen(true);
              }}
            >
              Custom Task
            </Button>
          </div>
        }
      />

      {/* Date Navigation Bar */}
      <div className="life-date-bar">
        <div className="life-date-controls">
          <button
            type="button"
            className="life-date-nav-btn"
            onClick={() => setSelectedDate((d) => addDays(d, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft size={16} />
          </button>

          <label className="life-date-display">
            <Calendar size={14} color="var(--color-primary)" />
            <span>{isToday ? `Today · ${displaySelectedDate}` : displaySelectedDate}</span>
            <input
              type="date"
              value={selectedDate}
              max={todayStr}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              className="life-date-hidden-input"
              aria-label="Pick date"
            />
          </label>

          <button
            type="button"
            className="life-date-nav-btn"
            disabled={selectedDate >= todayStr}
            onClick={() => setSelectedDate((d) => (d < todayStr ? addDays(d, 1) : d))}
            aria-label="Next day"
          >
            <ChevronRight size={16} />
          </button>

          {!isToday && (
            <Button variant="secondary" size="sm" onClick={() => setSelectedDate(todayStr)}>
              Jump to Today
            </Button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="life-filter-pills">
          {(['all', 'fitness', 'nutrition', 'self-care', 'productivity', 'custom'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`life-filter-pill ${categoryFilter === cat ? 'active' : ''}`}
            >
              {cat === 'all' ? 'All' : LIFE_TASK_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Hero Progress Summary Card */}
      <div className={`life-hero-card ${summary.allCompleted ? 'all-complete' : ''}`}>
        <div className="life-hero-left">
          <div className="life-hero-ring-wrap">
            <svg width={radius * 2} height={radius * 2} style={{ transform: 'rotate(-90deg)' }}>
              <circle
                cx={radius}
                cy={radius}
                r={normR}
                stroke="var(--bg-subtle)"
                strokeWidth={stroke}
                fill="transparent"
              />
              <circle
                cx={radius}
                cy={radius}
                r={normR}
                stroke={summary.allCompleted ? '#22c55e' : 'var(--color-primary)'}
                strokeWidth={stroke}
                fill="transparent"
                strokeDasharray={`${circ} ${circ}`}
                style={{
                  strokeDashoffset: dashOffset,
                  strokeLinecap: 'round',
                  transition: 'stroke-dashoffset 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)',
                }}
              />
            </svg>
            <div className="life-hero-ring-label">
              <span className="life-hero-pct">{summary.overallPercentage}%</span>
              <span className="life-hero-sub">done</span>
            </div>
          </div>

          <div>
            <div className="life-hero-heading">
              {summary.allCompleted ? (
                <>
                  <Trophy size={20} color="#22c55e" />
                  <span>Perfect Day! Every goal hit</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} color="var(--color-primary)" />
                  <span>
                    {summary.completedTasks} of {summary.totalTasks} Goals Completed
                  </span>
                </>
              )}
            </div>
            <p className="life-hero-desc">
              {summary.allCompleted
                ? 'Amazing consistency! Your Dashboard heatmap and graphs just got a boost.'
                : summary.totalTasks === 0
                ? 'Create your first daily habit or task to start tracking.'
                : `${summary.totalTasks - summary.completedTasks} remaining for ${
                    isToday ? 'today' : displaySelectedDate
                  }. Tap any goal to log progress.`}
            </p>
          </div>
        </div>

        <div className="life-hero-stats">
          <div className="life-streak-chip">
            <Flame size={16} color="#f97316" />
            <div>
              <div className="life-streak-val">{activeStreak.currentStreak}d</div>
              <div className="life-streak-lbl">Active Streak</div>
            </div>
          </div>

          <div className="life-streak-chip">
            <Trophy size={16} color="#eab308" />
            <div>
              <div className="life-streak-val">{perfectStreak.currentStreak}d</div>
              <div className="life-streak-lbl">Perfect Streak</div>
            </div>
          </div>

          <div className="life-streak-chip">
            <Sparkles size={16} color="#10b981" />
            <div>
              <div className="life-streak-val">{activeStreak.longestStreak}d</div>
              <div className="life-streak-lbl">Best Streak</div>
            </div>
          </div>
        </div>
      </div>

      {/* Task Cards Grid */}
      {filteredStatuses.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={22} />}
          title={categoryFilter === 'all' ? 'No life tasks yet' : 'No tasks in this category'}
          description="Add a custom task tracked as Done/Not Done, Out of Total (like liters or grams), or Percentage."
          actionText="Add Custom Task"
          actionIcon={<Plus size={14} />}
          onAction={() => {
            setEditingTask(null);
            setIsModalOpen(true);
          }}
        />
      ) : (
        <div className="life-cards-grid">
          {filteredStatuses.map(({ task, value, percentage, completed }) => {
            const taskStreak = getTaskStreak(task, lifeLogs, todayStr);
            const recent7 = getRecentTaskHistory(task, lifeLogs, 7, selectedDate);
            const step = task.step || (task.type === 'percentage' ? 10 : 1);
            const target = task.targetValue || 1;
            const unit = task.unit ? ` ${task.unit}` : '';
            const isCelebrating = justCompletedId === task.id;

            return (
              <div
                key={task.id}
                className={`life-task-card ${completed ? 'completed' : ''} ${
                  isCelebrating ? 'reward-pop-card' : ''
                }`}
                style={{ '--task-color': task.color } as React.CSSProperties}
              >
                {/* Card Top Row */}
                <div className="life-task-top">
                  <div className="life-task-identity">
                    <div
                      className="life-task-icon-box"
                      style={{
                        backgroundColor: completed ? `${task.color}28` : `${task.color}18`,
                        color: task.color,
                      }}
                    >
                      <LifeTaskIconView icon={task.icon} size={20} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="life-task-name">{task.name}</div>
                      <div className="life-task-meta">
                        <span className="life-task-cat-tag">
                          {LIFE_TASK_CATEGORY_LABELS[task.category]}
                        </span>
                        <span className="life-task-type-tag">
                          {task.type === 'boolean'
                            ? 'Done / Not'
                            : task.type === 'quantity'
                            ? `Goal: ${formatNumberClean(target)}${unit}`
                            : 'Percentage'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="life-task-actions">
                    {taskStreak.currentStreak > 0 && (
                      <span className="life-mini-streak" title={`Best: ${taskStreak.longestStreak} days`}>
                        🔥 {taskStreak.currentStreak}
                      </span>
                    )}
                    <button
                      type="button"
                      className="life-icon-action"
                      title="Edit goal / target"
                      aria-label={`Edit ${task.name}`}
                      onClick={() => {
                        setEditingTask(task);
                        setIsModalOpen(true);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="life-icon-action danger"
                      title="Delete task"
                      aria-label={`Delete ${task.name}`}
                      onClick={() => setTaskToDelete(task)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                {/* Progress / Interactive Input Zone */}
                <div className="life-task-body">
                  {task.type === 'boolean' && (
                    <button
                      type="button"
                      onClick={(e) => handleToggleBoolean(task, completed, e)}
                      className={`life-bool-toggle ${completed ? 'checked' : ''}`}
                      style={
                        completed
                          ? { backgroundColor: task.color, borderColor: task.color, color: '#ffffff' }
                          : undefined
                      }
                    >
                      <span className={`life-check-circle ${completed ? 'pop' : ''}`}>
                        {completed && <Check size={15} strokeWidth={3} />}
                      </span>
                      <span>{completed ? 'Completed! Nice work' : 'Mark as Done'}</span>
                    </button>
                  )}

                  {task.type === 'quantity' && (
                    <div className="life-qty-zone">
                      <div className="life-qty-readout">
                        <div>
                          <span className="life-qty-current">{formatNumberClean(value)}</span>
                          <span className="life-qty-target">
                            {' '}/ {formatNumberClean(target)}{unit}
                          </span>
                        </div>
                        <Badge variant={completed ? 'success' : 'default'} size="sm">
                          {percentage}%
                        </Badge>
                      </div>

                      <div className="life-bar-track">
                        <div
                          className="life-bar-fill"
                          style={{
                            width: `${percentage}%`,
                            backgroundColor: completed ? '#22c55e' : task.color,
                          }}
                        />
                      </div>

                      <div className="life-qty-controls">
                        <button
                          type="button"
                          className="life-step-btn"
                          onClick={() => handleUpdateQuantity(task, value - step, completed)}
                          aria-label={`Decrease ${task.name}`}
                        >
                          <Minus size={14} />
                        </button>

                        <button
                          type="button"
                          className="life-quick-chip"
                          onClick={(e) => handleUpdateQuantity(task, value + step, completed, e)}
                        >
                          +{formatNumberClean(step)}{unit}
                        </button>

                        <button
                          type="button"
                          className="life-quick-chip"
                          onClick={(e) => handleUpdateQuantity(task, value + step * 2, completed, e)}
                        >
                          +{formatNumberClean(Number((step * 2).toFixed(2)))}{unit}
                        </button>

                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={value === 0 ? '' : value}
                          placeholder="0"
                          onChange={(e) => {
                            const num = e.target.value === '' ? 0 : Number(e.target.value);
                            if (Number.isFinite(num)) {
                              handleUpdateQuantity(task, num, completed);
                            }
                          }}
                          className="life-qty-input"
                          aria-label={`Enter exact value for ${task.name}`}
                        />

                        {!completed && (
                          <button
                            type="button"
                            className="life-complete-chip"
                            style={{ color: task.color, borderColor: `${task.color}55` }}
                            onClick={(e) => handleUpdateQuantity(task, target, completed, e)}
                            title="Complete goal"
                          >
                            <Check size={13} />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {task.type === 'percentage' && (
                    <div className="life-pct-zone">
                      <div className="life-qty-readout">
                        <span className="life-qty-current" style={{ color: completed ? '#22c55e' : 'var(--text-primary)' }}>
                          {formatLifeValue(task, value)}
                        </span>
                        <span className="life-pct-status">
                          {completed ? '✓ Done' : value > 0 ? 'In progress' : 'Not started'}
                        </span>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.min(100, Math.max(0, value))}
                        onChange={(e) => handleUpdatePercentage(task, Number(e.target.value), completed)}
                        className="life-pct-slider"
                        style={{ accentColor: completed ? '#22c55e' : task.color }}
                        aria-label={`${task.name} percentage slider`}
                      />

                      <div className="life-pct-presets">
                        {[0, 25, 50, 75, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            className={`life-preset-chip ${Math.round(value) === pct ? 'active' : ''}`}
                            style={
                              Math.round(value) === pct
                                ? {
                                    backgroundColor: pct === 100 ? '#22c55e' : task.color,
                                    borderColor: pct === 100 ? '#22c55e' : task.color,
                                    color: '#fff',
                                  }
                                : undefined
                            }
                            onClick={(e) => handleUpdatePercentage(task, pct, completed, e)}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Mini 7-Day Consistency Dots */}
                <div className="life-task-footer">
                  <span className="life-footer-label">Last 7 days</span>
                  <div className="life-7day-dots">
                    {recent7.map((d) => (
                      <div
                        key={d.dateStr}
                        className={`life-7day-dot ${d.dateStr === selectedDate ? 'current' : ''}`}
                        title={`${d.dateStr}: ${d.percentage}%`}
                        style={{
                          backgroundColor: d.completed
                            ? task.color
                            : d.percentage > 0
                            ? `${task.color}55`
                            : 'var(--bg-subtle)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 30-Day Habit Consistency Breakdown */}
      {monthlyStats.length > 0 && (
        <div className="smart-progress-card">
          <div className="smart-progress-header">
            <div>
              <h3 className="smart-progress-title">
                <Flame size={17} color="#f97316" />
                <span>30-Day Consistency Breakdown</span>
              </h3>
              <p className="smart-progress-subtitle">
                Average completion rate and active streaks ending {displaySelectedDate}
              </p>
            </div>
          </div>

          <div className="smart-habits-grid">
            {monthlyStats.map((st) => (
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
                    style={{ width: `${st.completionRate}%`, backgroundColor: st.task.color }}
                  />
                </div>

                <div className="smart-habit-stat-val">
                  <strong>{st.completionRate}%</strong>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    ({st.completedDays}/{st.totalDays}d)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <LifeTaskModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTaskModal}
        editingTask={editingTask}
      />

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(taskToDelete)}
        onCancel={() => setTaskToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Life Task?"
        description={
          taskToDelete
            ? `Remove "${taskToDelete.name}" and hide it from your Life Tracker? Past log entries for this task will also be removed.`
            : ''
        }
        confirmText="Delete"
        isDangerous
      />
    </div>
  );
};

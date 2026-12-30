import React, { useState, useEffect } from 'react';
import { CheckSquare, Hash, Percent } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { LIFE_TASK_COLORS, LIFE_TASK_CATEGORY_LABELS } from '../../services/lifeTrackerService';
import { LIFE_TASK_ICON_OPTIONS, LifeTaskIconView } from './LifeTaskIconView';
import type {
  LifeTask,
  LifeTaskType,
  LifeTaskCategory,
  LifeTaskIcon,
} from '../../types';

export interface LifeTaskFormData {
  name: string;
  type: LifeTaskType;
  category: LifeTaskCategory;
  icon: LifeTaskIcon;
  color: string;
  targetValue?: number;
  unit?: string;
  step?: number;
}

interface LifeTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: LifeTaskFormData) => void;
  editingTask?: LifeTask | null;
}

const TYPE_OPTIONS: Array<{
  id: LifeTaskType;
  title: string;
  desc: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'boolean',
    title: 'Done / Not Done',
    desc: 'Simple daily checkbox (Gym, Skincare, Meditation)',
    icon: <CheckSquare size={18} />,
  },
  {
    id: 'quantity',
    title: 'Out of Total',
    desc: 'Track amount vs goal (4 L water, 140 g protein, 30 pages)',
    icon: <Hash size={18} />,
  },
  {
    id: 'percentage',
    title: 'Percentage (%)',
    desc: 'Track work from 0% to 100% (Project, Cleaning, Prep)',
    icon: <Percent size={18} />,
  },
];

export const LifeTaskModal: React.FC<LifeTaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTask,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<LifeTaskType>('boolean');
  const [category, setCategory] = useState<LifeTaskCategory>('custom');
  const [icon, setIcon] = useState<LifeTaskIcon>('target');
  const [color, setColor] = useState(LIFE_TASK_COLORS[4]);
  const [targetValue, setTargetValue] = useState('10');
  const [unit, setUnit] = useState('pages');
  const [step, setStep] = useState('1');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setName(editingTask.name);
      setType(editingTask.type);
      setCategory(editingTask.category);
      setIcon(editingTask.icon);
      setColor(editingTask.color);
      setTargetValue(editingTask.targetValue !== undefined ? String(editingTask.targetValue) : '10');
      setUnit(editingTask.unit || '');
      setStep(editingTask.step !== undefined ? String(editingTask.step) : '1');
    } else {
      setName('');
      setType('quantity');
      setCategory('custom');
      setIcon('target');
      setColor(LIFE_TASK_COLORS[4]);
      setTargetValue('30');
      setUnit('pages');
      setStep('5');
    }
    setError('');
  }, [isOpen, editingTask]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a task or habit name.');
      return;
    }

    if (type === 'quantity') {
      const parsedTarget = Number(targetValue);
      if (!Number.isFinite(parsedTarget) || parsedTarget <= 0) {
        setError('Target amount must be a positive number.');
        return;
      }
      const parsedStep = Number(step);
      onSave({
        name: trimmed,
        type,
        category,
        icon,
        color,
        targetValue: parsedTarget,
        unit: unit.trim(),
        step: Number.isFinite(parsedStep) && parsedStep > 0 ? parsedStep : 1,
      });
    } else {
      onSave({
        name: trimmed,
        type,
        category,
        icon,
        color,
        step: type === 'percentage' ? 10 : undefined,
      });
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingTask ? `Edit "${editingTask.name}"` : 'Create Custom Life Task'}
      subtitle="Choose how you want to measure this habit or daily goal."
      size="md"
      footer={
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={handleSubmit}>
            {editingTask ? 'Save Changes' : 'Create Task'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Input
          label="Task / Habit Name"
          placeholder="e.g., Read Book, Walk 10k Steps, Deep Work, Morning Walk"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError('');
          }}
          error={error}
          required
        />

        {/* Tracking Type Selector Cards */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Tracking Style</label>
          <div className="life-type-grid">
            {TYPE_OPTIONS.map((opt) => {
              const selected = type === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id)}
                  className={`life-type-option ${selected ? 'selected' : ''}`}
                  style={
                    selected
                      ? {
                          borderColor: color,
                          backgroundColor: `${color}15`,
                        }
                      : undefined
                  }
                >
                  <div
                    className="life-type-option-icon"
                    style={{
                      color: selected ? color : 'var(--text-muted)',
                      backgroundColor: selected ? `${color}22` : 'var(--bg-subtle)',
                    }}
                  >
                    {opt.icon}
                  </div>
                  <div className="life-type-option-title">{opt.title}</div>
                  <div className="life-type-option-desc">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Conditional Quantity Inputs */}
        {type === 'quantity' && (
          <div className="life-quantity-config-row">
            <Input
              label="Daily Total Goal"
              type="number"
              step="any"
              min="0.1"
              placeholder="e.g., 4 or 150"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              required
            />
            <Input
              label="Unit"
              placeholder="L, g, ml, pages..."
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
            <Input
              label="Quick + Step"
              type="number"
              step="any"
              min="0.05"
              placeholder="e.g., 0.25 or 10"
              value={step}
              onChange={(e) => setStep(e.target.value)}
            />
          </div>
        )}

        <Select
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as LifeTaskCategory)}
          options={(Object.keys(LIFE_TASK_CATEGORY_LABELS) as LifeTaskCategory[]).map((cat) => ({
            value: cat,
            label: LIFE_TASK_CATEGORY_LABELS[cat],
          }))}
        />

        {/* Icon Picker */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Icon</label>
          <div className="life-icon-picker">
            {LIFE_TASK_ICON_OPTIONS.map((opt) => {
              const selected = icon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => setIcon(opt.id)}
                  className={`life-icon-choice ${selected ? 'selected' : ''}`}
                  style={
                    selected
                      ? { borderColor: color, backgroundColor: `${color}1f`, color }
                      : undefined
                  }
                >
                  <LifeTaskIconView icon={opt.id} size={17} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Accent Color Swatches */}
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">Accent Color</label>
          <div className="life-color-picker">
            {LIFE_TASK_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Select color ${c}`}
                onClick={() => setColor(c)}
                className={`life-color-swatch ${color === c ? 'selected' : ''}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
};

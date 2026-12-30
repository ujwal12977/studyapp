import React from 'react';
import {
  Dumbbell,
  Droplets,
  Sparkles,
  Beef,
  BookOpen,
  Brain,
  Footprints,
  Moon,
  Heart,
  Sun,
  Flame,
  Target,
  CheckCircle2,
  Utensils,
  Code2,
  Music,
} from 'lucide-react';
import type { LifeTaskIcon } from '../../types';

export const LIFE_TASK_ICON_OPTIONS: Array<{ id: LifeTaskIcon; label: string }> = [
  { id: 'dumbbell', label: 'Gym' },
  { id: 'droplets', label: 'Water' },
  { id: 'sparkles', label: 'Skincare' },
  { id: 'beef', label: 'Protein' },
  { id: 'utensils', label: 'Diet' },
  { id: 'footprints', label: 'Steps' },
  { id: 'heart', label: 'Health' },
  { id: 'moon', label: 'Sleep' },
  { id: 'sun', label: 'Morning' },
  { id: 'book', label: 'Reading' },
  { id: 'brain', label: 'Mind' },
  { id: 'code', label: 'Coding' },
  { id: 'flame', label: 'Streak' },
  { id: 'target', label: 'Goal' },
  { id: 'music', label: 'Hobby' },
  { id: 'check', label: 'Task' },
];

export const LifeTaskIconView: React.FC<{
  icon: LifeTaskIcon;
  size?: number;
  color?: string;
}> = ({ icon, size = 18, color }) => {
  const props = { size, color };
  switch (icon) {
    case 'dumbbell':
      return <Dumbbell {...props} />;
    case 'droplets':
      return <Droplets {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'beef':
      return <Beef {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'brain':
      return <Brain {...props} />;
    case 'footprints':
      return <Footprints {...props} />;
    case 'moon':
      return <Moon {...props} />;
    case 'heart':
      return <Heart {...props} />;
    case 'sun':
      return <Sun {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'target':
      return <Target {...props} />;
    case 'utensils':
      return <Utensils {...props} />;
    case 'code':
      return <Code2 {...props} />;
    case 'music':
      return <Music {...props} />;
    case 'check':
    default:
      return <CheckCircle2 {...props} />;
  }
};

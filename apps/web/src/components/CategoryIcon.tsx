import {
  Award,
  Brain,
  Compass,
  Crown,
  Flame,
  Gamepad2,
  Gauge,
  Heart,
  Puzzle,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';

interface CategoryIconProps {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}

const ICON_MAP = {
  Puzzle,
  Gamepad2,
  Gauge,
  Compass,
  Brain,
  Crown,
  Trophy,
  Sparkles,
  Zap,
  Heart,
  Flame,
  Award,
} as const;

export default function CategoryIcon({ name, className = 'h-5 w-5', style }: CategoryIconProps) {
  const Icon = ICON_MAP[name as keyof typeof ICON_MAP] ?? Gamepad2;
  return <Icon className={className} style={style} aria-hidden="true" />;
}

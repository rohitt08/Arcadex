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

function SteeringWheel({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M3.3 10.2h6.6" />
      <path d="M14.1 10.2h6.6" />
      <path d="M12 14.2v6.6" />
    </svg>
  );
}

const ICON_MAP = {
  Puzzle,
  Gamepad2,
  Gauge,
  SteeringWheel,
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

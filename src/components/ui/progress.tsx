'use client';

import { cn } from '@/lib/utils';

interface ProgressProps {
  value: number;
  max?: number;
  className?: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
  color?: 'cyan' | 'green' | 'orange' | 'red' | 'gradient';
}

export function Progress({
  value,
  max = 100,
  className,
  showLabel,
  size = 'md',
  color = 'cyan',
}: ProgressProps) {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));

  const sizes = {
    sm: 'h-1',
    md: 'h-2',
    lg: 'h-3',
  };

  const colors = {
    cyan: 'bg-neon-cyan',
    green: 'bg-neon-green',
    orange: 'bg-neon-orange',
    red: 'bg-red-500',
    gradient: 'bg-gradient-to-r from-neon-cyan to-neon-magenta',
  };

  return (
    <div className={cn('w-full', className)}>
      <div className={cn('w-full bg-muted rounded-full overflow-hidden', sizes[size])}>
        <div
          className={cn('h-full rounded-full transition-all duration-500', colors[color])}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showLabel && (
        <p className="mt-1 text-xs text-muted-foreground text-right">{Math.round(percentage)}%</p>
      )}
    </div>
  );
}

interface ScoreRingProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export function ScoreRing({ score, size = 'md', showLabel = true, className }: ScoreRingProps) {
  const sizes = {
    sm: { ring: 'w-12 h-12', text: 'text-sm', stroke: 4 },
    md: { ring: 'w-16 h-16', text: 'text-lg', stroke: 5 },
    lg: { ring: 'w-20 h-20', text: 'text-xl', stroke: 6 },
  };

  const getColor = (score: number) => {
    if (score >= 85) return '#39ff14'; // green
    if (score >= 70) return '#ff6600'; // orange
    return '#ef4444'; // red
  };

  const color = getColor(score);
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className={cn('relative', sizes[size].ring, className)}>
      <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
        {/* Background circle */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={sizes[size].stroke}
          className="text-muted"
        />
        {/* Progress circle */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={sizes[size].stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-500"
        />
      </svg>
      {showLabel && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={cn('font-bold', sizes[size].text)} style={{ color }}>
            {score}
          </span>
        </div>
      )}
    </div>
  );
}

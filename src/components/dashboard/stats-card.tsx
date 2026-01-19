'use client';

import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface StatsCardProps {
  title: string;
  value: string | number;
  change?: {
    value: number;
    trend: 'up' | 'down' | 'neutral';
  };
  icon: LucideIcon;
  iconColor?: 'cyan' | 'magenta' | 'green' | 'orange';
}

export function StatsCard({ title, value, change, icon: Icon, iconColor = 'cyan' }: StatsCardProps) {
  const iconColors = {
    cyan: 'text-neon-cyan bg-neon-cyan/10',
    magenta: 'text-neon-magenta bg-neon-magenta/10',
    green: 'text-neon-green bg-neon-green/10',
    orange: 'text-neon-orange bg-neon-orange/10',
  };

  const trendColors = {
    up: 'text-neon-green',
    down: 'text-red-500',
    neutral: 'text-muted-foreground',
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-2 text-3xl font-bold">{value}</p>
          {change && (
            <p className={cn('mt-1 text-sm', trendColors[change.trend])}>
              {change.trend === 'up' ? '+' : change.trend === 'down' ? '-' : ''}
              {Math.abs(change.value)}%
              <span className="text-muted-foreground ml-1">vs last week</span>
            </p>
          )}
        </div>
        <div className={cn('p-3 rounded-lg', iconColors[iconColor])}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

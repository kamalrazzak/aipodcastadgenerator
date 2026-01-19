'use client';

import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'react';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'cyan' | 'magenta' | 'green' | 'orange' | 'red';
}

export function Badge({ className, variant = 'default', children, ...props }: BadgeProps) {
  const variants = {
    default: 'bg-muted text-muted-foreground',
    cyan: 'bg-neon-cyan/20 text-neon-cyan',
    magenta: 'bg-neon-magenta/20 text-neon-magenta',
    green: 'bg-neon-green/20 text-neon-green',
    orange: 'bg-neon-orange/20 text-neon-orange',
    red: 'bg-red-500/20 text-red-500',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

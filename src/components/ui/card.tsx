'use client';

import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  glow?: 'cyan' | 'magenta' | 'green' | 'orange';
}

export function Card({ className, hover, glow, children, ...props }: CardProps) {
  const glowColors = {
    cyan: 'hover:shadow-[0_0_20px_theme(colors.neon.cyan/30)]',
    magenta: 'hover:shadow-[0_0_20px_theme(colors.neon.magenta/30)]',
    green: 'hover:shadow-[0_0_20px_theme(colors.neon.green/30)]',
    orange: 'hover:shadow-[0_0_20px_theme(colors.neon.orange/30)]',
  };

  return (
    <div
      className={cn(
        'bg-card border border-border rounded-xl p-6',
        hover && 'hover:border-neon-cyan/30 transition-all duration-200',
        glow && glowColors[glow],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {}

export function CardHeader({ className, children, ...props }: CardHeaderProps) {
  return (
    <div className={cn('mb-4', className)} {...props}>
      {children}
    </div>
  );
}

interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {}

export function CardTitle({ className, children, ...props }: CardTitleProps) {
  return (
    <h3 className={cn('text-lg font-semibold', className)} {...props}>
      {children}
    </h3>
  );
}

interface CardDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {}

export function CardDescription({ className, children, ...props }: CardDescriptionProps) {
  return (
    <p className={cn('text-sm text-muted-foreground', className)} {...props}>
      {children}
    </p>
  );
}

interface CardContentProps extends HTMLAttributes<HTMLDivElement> {}

export function CardContent({ className, children, ...props }: CardContentProps) {
  return (
    <div className={cn('', className)} {...props}>
      {children}
    </div>
  );
}

interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {}

export function CardFooter({ className, children, ...props }: CardFooterProps) {
  return (
    <div className={cn('mt-4 pt-4 border-t border-border flex items-center gap-3', className)} {...props}>
      {children}
    </div>
  );
}

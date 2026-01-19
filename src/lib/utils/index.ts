import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge Tailwind classes with clsx
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format a date for display
 */
export function formatDate(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Format a date with time
 */
export function formatDateTime(date: Date | string): string {
  const d = new Date(date);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Format duration in milliseconds to human-readable
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

/**
 * Format ad length enum to display string
 */
export function formatAdLength(length: string): string {
  const map: Record<string, string> = {
    THIRTY_SEC: '30 seconds',
    FORTY_FIVE_SEC: '45 seconds',
    SIXTY_SEC: '60 seconds',
  };
  return map[length] || length;
}

/**
 * Format ad style enum to display string
 */
export function formatAdStyle(style: string): string {
  const map: Record<string, string> = {
    HOST_READ: 'Host-Read',
    PRODUCED: 'Produced',
  };
  return map[style] || style;
}

/**
 * Format emotion enum to display string
 */
export function formatEmotion(emotion: string): string {
  return emotion.charAt(0) + emotion.slice(1).toLowerCase();
}

/**
 * Format status to display string and color
 */
export function formatStatus(status: string): { label: string; color: string } {
  const statusMap: Record<string, { label: string; color: string }> = {
    DRAFT: { label: 'Draft', color: 'text-gray-400' },
    GENERATING: { label: 'Generating', color: 'text-neon-cyan' },
    REFINING: { label: 'Refining', color: 'text-neon-orange' },
    FINAL: { label: 'Complete', color: 'text-neon-green' },
    FAILED: { label: 'Failed', color: 'text-red-500' },
  };
  return statusMap[status] || { label: status, color: 'text-gray-400' };
}

/**
 * Get score color based on value
 */
export function getScoreColor(score: number): string {
  if (score >= 85) return 'text-neon-green';
  if (score >= 70) return 'text-neon-orange';
  return 'text-red-500';
}

/**
 * Get score background color based on value
 */
export function getScoreBgColor(score: number): string {
  if (score >= 85) return 'bg-neon-green/20';
  if (score >= 70) return 'bg-neon-orange/20';
  return 'bg-red-500/20';
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/**
 * Debounce function
 */
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Generate a random ID
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2, 15);
}

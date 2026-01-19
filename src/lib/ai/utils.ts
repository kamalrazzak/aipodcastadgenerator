/**
 * AI Utility Functions
 */

/**
 * Check if demo mode is enabled
 */
export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === 'true';
}

/**
 * Log prompt and response for debugging/auditing
 */
export function logPrompt(
  provider: string,
  model: string,
  prompt: string,
  response: string
): void {
  if (process.env.NODE_ENV === 'development') {
    console.log(`\n[${provider}/${model}] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log('PROMPT:', prompt.slice(0, 500) + (prompt.length > 500 ? '...' : ''));
    console.log('RESPONSE:', response.slice(0, 500) + (response.length > 500 ? '...' : ''));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  }
}

/**
 * Retry wrapper for API calls
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Unknown error');

      // Check if it's a rate limit error
      const isRateLimit =
        lastError.message.includes('rate_limit') ||
        lastError.message.includes('429') ||
        lastError.message.includes('Too Many Requests');

      if (isRateLimit) {
        // Exponential backoff for rate limits
        const backoffMs = delayMs * Math.pow(2, attempt);
        console.log(`Rate limited, retrying in ${backoffMs}ms (attempt ${attempt + 1}/${maxRetries})`);
        await sleep(backoffMs);
        continue;
      }

      // For other errors, shorter delay
      if (attempt < maxRetries - 1) {
        console.log(`Error: ${lastError.message}, retrying in ${delayMs}ms (attempt ${attempt + 1}/${maxRetries})`);
        await sleep(delayMs);
      }
    }
  }

  throw lastError || new Error('Max retries exceeded');
}

/**
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Truncate text to a maximum length
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/**
 * Calculate approximate token count (rough estimate)
 */
export function estimateTokens(text: string): number {
  // Rough estimate: ~4 characters per token for English text
  return Math.ceil(text.length / 4);
}

/**
 * Sanitize text for prompts (remove problematic characters)
 */
export function sanitizeForPrompt(text: string): string {
  return text
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '') // Remove control characters
    .replace(/```/g, "'''") // Replace code blocks to avoid confusion
    .trim();
}

/**
 * Extract JSON from a string that might have extra text
 */
export function extractJSON<T>(text: string): T | null {
  try {
    // First, try direct parse
    return JSON.parse(text);
  } catch {
    // Try to find JSON in the text
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Format duration in seconds to human-readable string
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
}

/**
 * Generate a unique chain ID for tracking prompt chains
 */
export function generateChainId(): string {
  return `chain_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

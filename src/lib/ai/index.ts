/**
 * AI Abstraction Layer
 *
 * Provides provider-agnostic interfaces for all AI operations.
 * Each adapter:
 * - Logs prompt input/output
 * - Returns structured JSON
 * - Supports retries
 * - Works with demo mode
 */

export { runGPT, runCreativeDirector, runFeedbackRewrite } from './gpt';
export { runHUMAID } from './humaid';
export { runGeminiImage } from './gemini';
export { runVisionAnalysis } from './vision';
export { runVeo } from './veo';
export { runCreativeQA } from './qa';

// Re-export types
export type {
  AIResponse,
  CreativeConceptInput,
  CreativeConcept,
  HUMAIDInput,
  HUMAIDOutput,
  ImageGenerationInput,
  ImageGenerationOutput,
  VisionAnalysisInput,
  VisionAnalysisOutput,
  VideoGenerationInput,
  VideoGenerationOutput,
  QAInput,
  QAOutput,
} from '@/types';

// ============================================
// AI Response Types
// ============================================

export interface AIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  promptUsed: string;
  tokensUsed?: number;
  latencyMs: number;
}

// ============================================
// Creative Director Types
// ============================================

export interface CreativeConceptInput {
  brand: string;
  product: string;
  offer: string;
  icp: string;
  pricePoint?: string;
  primaryObjection?: string;
  desiredEmotion: Emotion;
  adLength: AdLength;
  style: AdStyle;
}

export interface CreativeConcept {
  coreBeliefToInstall: string;
  emotionalJourneyArc: {
    opening: string;
    tension: string;
    resolution: string;
    close: string;
  };
  podcastNativeAngle: string;
  hookStyle: HookStyle;
  hookText: string;
  visualMetaphor: {
    concept: string;
    description: string;
    emotionalIntent: string;
  };
  scriptStructure: {
    hook: string;
    problem: string;
    agitation: string;
    solution: string;
    proof: string;
    cta: string;
  };
}

export type HookStyle = 'confession' | 'curiosity' | 'authority' | 'contrast';
export type Emotion = 'TRUST' | 'URGENCY' | 'CURIOSITY' | 'RELIEF' | 'EXCITEMENT';
export type AdLength = 'THIRTY_SEC' | 'FORTY_FIVE_SEC' | 'SIXTY_SEC';
export type AdStyle = 'HOST_READ' | 'PRODUCED';

// ============================================
// HUMAID Script Types
// ============================================

export interface HUMAIDInput {
  scriptOutline: CreativeConcept['scriptStructure'];
  emotionalIntent: string;
  adLength: AdLength;
  style: AdStyle;
  hookText: string;
}

export interface HUMAIDOutput {
  naturalScript: string;
  cadenceMarkers: CadenceMarker[];
  emphasisNotes: EmphasisNote[];
}

export interface CadenceMarker {
  position: number;
  type: 'pause' | 'speed_up' | 'slow_down' | 'breath';
  duration?: string;
}

export interface EmphasisNote {
  word: string;
  position: number;
  type: 'stress' | 'soften' | 'elongate';
}

// ============================================
// Image Generation Types
// ============================================

export interface ImageGenerationInput {
  visualMetaphor: CreativeConcept['visualMetaphor'];
  brand: string;
  desiredEmotion: Emotion;
}

export interface ImageGenerationOutput {
  imageUrl?: string;
  imageData?: Buffer;
  promptUsed: string;
  metaphorType: string;
  conceptExplanation: string;
}

// ============================================
// Vision Analysis Types
// ============================================

export interface VisionAnalysisInput {
  imageUrl?: string;
  imageData?: Buffer;
  originalConcept: CreativeConcept;
}

export interface VisionAnalysisOutput {
  storyNarrative: string;
  emotionalTakeaway: string;
  underlyingNarrative: string;
  impliedTransformation: string;
  psychologicalAnalysis: string;
  refinedCreativePrompt: string;
}

// ============================================
// Video Generation Types
// ============================================

export interface VideoGenerationInput {
  refinedPrompt: string;
  narrativeBeats: string[];
  visualPacing: 'slow' | 'medium' | 'fast';
  emotionalArc: string;
  ctaMoment: string;
  adLength: AdLength;
}

export interface VideoGenerationOutput {
  videoUrl?: string;
  thumbnailUrl?: string;
  status: 'generating' | 'completed' | 'failed';
  errorMessage?: string;
}

// ============================================
// QA Types
// ============================================

export interface QAInput {
  script: string;
  concept: CreativeConcept;
  videoUrl?: string;
  style: AdStyle;
}

export interface QAOutput {
  overallScore: number;
  scores: {
    trust: number;
    naturalness: number;
    hookStrength: number;
    believability: number;
    conversionIntent: number;
  };
  checks: {
    feelsLikePodcastAd: boolean;
    wouldHostSayThis: boolean;
    tooSalesy: boolean;
    beliefEstablished: boolean;
    hookStrongFirst3Sec: boolean;
    transformationClear: boolean;
  };
  specificFailures: string[];
  whatFeelsWrong: string;
  rewriteGuidance: string;
  passed: boolean;
}

// ============================================
// Pipeline Types
// ============================================

export type PipelineStage =
  | 'CREATIVE_DIRECTOR'
  | 'HUMAID_SCRIPT'
  | 'GEMINI_IMAGE'
  | 'VISION_ANALYSIS'
  | 'VEO_VIDEO'
  | 'CREATIVE_QA'
  | 'FEEDBACK_REWRITE';

export interface PipelineContext {
  projectId: string;
  iterationNum: number;
  concept?: CreativeConcept;
  script?: HUMAIDOutput;
  image?: ImageGenerationOutput;
  visionAnalysis?: VisionAnalysisOutput;
  video?: VideoGenerationOutput;
  qa?: QAOutput;
}

// ============================================
// Job Types
// ============================================

export interface GenerationJobData {
  projectId: string;
  iterationNum: number;
  stage: PipelineStage;
  context: PipelineContext;
}

export interface JobResult {
  success: boolean;
  stage: PipelineStage;
  nextStage?: PipelineStage;
  context: PipelineContext;
  error?: string;
}

// ============================================
// Final Output Types
// ============================================

export interface FinalAdOutput {
  script: string;
  hookVariations: string[];
  ctaVariations: string[];
  creativeRationale: string;
  video?: {
    url: string;
    thumbnailUrl?: string;
  };
  promptChainHistory: PromptChainEntry[];
  totalIterations: number;
  finalQAScore: number;
}

export interface PromptChainEntry {
  stage: PipelineStage;
  provider: string;
  promptInput: string;
  promptOutput: string;
  timestamp: Date;
}

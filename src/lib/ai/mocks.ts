/**
 * Mock Providers for Demo Mode
 *
 * These provide realistic responses without making actual API calls.
 * Used for development, testing, and demo purposes.
 */

import type {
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

/**
 * Mock Creative Concept Generation
 */
export function mockCreativeConcept(input: CreativeConceptInput): CreativeConcept {
  const hookStyles: Record<string, string> = {
    TRUST: 'authority',
    URGENCY: 'curiosity',
    CURIOSITY: 'curiosity',
    RELIEF: 'confession',
    EXCITEMENT: 'contrast',
  };

  const hooks: Record<string, string> = {
    TRUST: `I've been using ${input.product} for the past three months, and I need to tell you something...`,
    URGENCY: `What if I told you there's a better way to solve ${input.primaryObjection || 'your biggest challenge'}?`,
    CURIOSITY: `Here's something most people don't know about ${input.brand}...`,
    RELIEF: `I used to struggle with this exact problem. Then I discovered ${input.product}.`,
    EXCITEMENT: `Remember life before you discovered your favorite tool? That's where you are right now.`,
  };

  return {
    coreBeliefToInstall: `${input.product} is the trusted solution that ${input.icp} have been waiting for.`,
    emotionalJourneyArc: {
      opening: `Start with recognition - the listener feels seen and understood`,
      tension: `Build relatable frustration around ${input.primaryObjection || 'common pain points'}`,
      resolution: `${input.product} enters as the natural solution, not a hard sell`,
      close: `Leave them feeling confident and curious to learn more`,
    },
    podcastNativeAngle: `Position ${input.brand} as something the host personally discovered and wanted to share with their audience - like a recommendation from a friend.`,
    hookStyle: hookStyles[input.desiredEmotion] as CreativeConcept['hookStyle'],
    hookText: hooks[input.desiredEmotion],
    visualMetaphor: {
      concept: 'Before/After Transformation',
      description: `A split-screen visual showing the frustration and chaos of life without ${input.product} transitioning to the clarity and ease of life with it. Warm colors, authentic moments, real people.`,
      emotionalIntent: `Evoke ${input.desiredEmotion.toLowerCase()} through visual contrast`,
    },
    scriptStructure: {
      hook: hooks[input.desiredEmotion],
      problem: `You know that feeling when ${input.primaryObjection || "things just don't work the way they should"}?`,
      agitation: `It's frustrating. It wastes time. And honestly, it doesn't have to be this way.`,
      solution: `That's why I started using ${input.product}. ${input.offer}.`,
      proof: `And I'm not the only one - ${input.icp} are making the switch every day.`,
      cta: `Head to the link in the show notes to try ${input.product} for yourself. ${input.offer}.`,
    },
  };
}

/**
 * Mock Feedback Rewrite
 */
export function mockFeedbackRewrite(
  original: CreativeConcept,
  feedback: QAOutput
): CreativeConcept {
  // Simulate improvements based on feedback
  const improved = { ...original };

  if (feedback.scores.naturalness < 80) {
    improved.hookText = improved.hookText.replace(/I need to tell you/, "I wanted to share");
  }

  if (feedback.scores.hookStrength < 80) {
    improved.hookText = `Okay, real talk for a second... ${improved.hookText}`;
  }

  if (feedback.checks.tooSalesy) {
    improved.scriptStructure.solution = improved.scriptStructure.solution.replace(
      /That's why I started using/,
      "So I gave it a try, and honestly,"
    );
  }

  return improved;
}

/**
 * Mock HUMAID Output
 */
export function mockHUMAIDOutput(input: HUMAIDInput): HUMAIDOutput {
  const wordCount = {
    THIRTY_SEC: 75,
    FORTY_FIVE_SEC: 110,
    SIXTY_SEC: 150,
  }[input.adLength];

  const naturalScript = `${input.hookText}

[pause]

${input.scriptOutline.problem} I know, I've been there. ${input.scriptOutline.agitation}

[breath]

But here's the thing - ${input.scriptOutline.solution}

And look, I don't say this about a lot of products, but this one actually delivers. ${input.scriptOutline.proof}

[slow down]

${input.scriptOutline.cta}

Trust me on this one.`;

  return {
    naturalScript: naturalScript.slice(0, wordCount * 5), // Rough approximation
    cadenceMarkers: [
      { position: 0, type: 'pause', duration: 'beat' },
      { position: 150, type: 'breath' },
      { position: 300, type: 'slow_down' },
      { position: 450, type: 'pause', duration: 'half' },
    ],
    emphasisNotes: [
      { word: 'actually', position: 200, type: 'stress' },
      { word: 'trust', position: 400, type: 'soften' },
    ],
  };
}

/**
 * Mock Image Generation Output
 */
export function mockImageGeneration(input: ImageGenerationInput): ImageGenerationOutput {
  return {
    imageUrl: `https://placehold.co/1920x1080/1a1a2e/00f5ff?text=${encodeURIComponent(input.brand)}+Visual`,
    promptUsed: `A powerful visual metaphor for ${input.brand}: ${input.visualMetaphor.description}. Style: ${input.desiredEmotion.toLowerCase()}, cinematic lighting, professional photography.`,
    metaphorType: input.visualMetaphor.concept,
    conceptExplanation: input.visualMetaphor.description,
  };
}

/**
 * Mock Vision Analysis Output
 */
export function mockVisionAnalysis(input: VisionAnalysisInput): VisionAnalysisOutput {
  return {
    storyNarrative: `The image tells a story of transformation - from struggle to success, anchored by the brand's promise of ${input.originalConcept.coreBeliefToInstall}.`,
    emotionalTakeaway: `Viewers feel a sense of ${input.originalConcept.emotionalJourneyArc.close.toLowerCase()}`,
    underlyingNarrative: `The hero's journey compressed into a single frame - the moment of realization that change is possible.`,
    impliedTransformation: `From frustration and complexity to clarity and ease. The before state feels heavy; the after state feels light.`,
    psychologicalAnalysis: `The image works because it creates immediate recognition. The viewer sees themselves in the "before" and desires the "after." This is aspirational without feeling unattainable.`,
    refinedCreativePrompt: `Create a video that captures this transformation journey: Start in a dimly lit, cluttered space representing the "before" state. Gradually transition to a bright, organized environment. Focus on human moments - a deep breath, a smile of relief, the satisfaction of ease. End with a warm, inviting scene that feels like home. Pacing: Start slow and heavy, accelerate through the transformation, settle into calm confidence.`,
  };
}

/**
 * Mock Video Generation Output
 */
export function mockVideoGeneration(input: VideoGenerationInput): VideoGenerationOutput {
  return {
    videoUrl: `https://demo.example.com/videos/ad-${Date.now()}.mp4`,
    thumbnailUrl: `https://placehold.co/1920x1080/1a1a2e/ff00ff?text=Video+Preview`,
    status: 'completed',
  };
}

/**
 * Mock QA Output
 */
export function mockQAOutput(input: QAInput): QAOutput {
  // Simulate realistic scoring
  const baseScore = 75 + Math.floor(Math.random() * 20);

  const trustScore = baseScore + Math.floor(Math.random() * 10) - 5;
  const naturalnessScore = baseScore + Math.floor(Math.random() * 10) - 5;
  const hookStrength = baseScore + Math.floor(Math.random() * 15) - 7;
  const believability = baseScore + Math.floor(Math.random() * 10) - 5;
  const conversionIntent = baseScore + Math.floor(Math.random() * 10) - 5;

  const overallScore = Math.floor(
    (trustScore + naturalnessScore + hookStrength + believability + conversionIntent) / 5
  );

  const passed = overallScore >= 85;

  const specificFailures: string[] = [];
  const improvements: string[] = [];

  if (naturalnessScore < 80) {
    specificFailures.push('Script feels slightly over-written. Some phrases sound more written than spoken.');
    improvements.push('Add more conversational filler words and natural pauses.');
  }

  if (hookStrength < 80) {
    specificFailures.push('The hook takes too long to create curiosity. First 3 seconds need more punch.');
    improvements.push('Start with a more provocative statement or question.');
  }

  if (trustScore < 80) {
    specificFailures.push('The proof section feels generic. Needs more specific, believable details.');
    improvements.push('Add specific numbers, timeframes, or personal anecdotes.');
  }

  if (conversionIntent < 80) {
    specificFailures.push('The call-to-action feels disconnected from the emotional journey.');
    improvements.push('Make the CTA feel like a natural next step, not a sales pitch.');
  }

  return {
    overallScore,
    scores: {
      trust: Math.min(100, Math.max(0, trustScore)),
      naturalness: Math.min(100, Math.max(0, naturalnessScore)),
      hookStrength: Math.min(100, Math.max(0, hookStrength)),
      believability: Math.min(100, Math.max(0, believability)),
      conversionIntent: Math.min(100, Math.max(0, conversionIntent)),
    },
    checks: {
      feelsLikePodcastAd: overallScore > 70,
      wouldHostSayThis: naturalnessScore > 75,
      tooSalesy: conversionIntent > 85 && trustScore < 75,
      beliefEstablished: believability > 75,
      hookStrongFirst3Sec: hookStrength > 80,
      transformationClear: trustScore > 70 && believability > 70,
    },
    specificFailures: specificFailures.length > 0 ? specificFailures : ['Minor refinements needed for optimal performance.'],
    whatFeelsWrong: passed
      ? 'Overall strong execution. Minor polish could elevate it further.'
      : 'The ad has good bones but needs refinement to feel truly authentic and compelling.',
    rewriteGuidance: passed
      ? 'Consider A/B testing hook variations to optimize engagement.'
      : improvements.join(' '),
    passed,
  };
}

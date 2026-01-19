import OpenAI from 'openai';
import type {
  AIResponse,
  CreativeConceptInput,
  CreativeConcept,
  QAOutput,
} from '@/types';
import { logPrompt, withRetry, isDemoMode } from './utils';
import { mockCreativeConcept, mockFeedbackRewrite } from './mocks';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

/**
 * Generic GPT runner for arbitrary prompts
 */
export async function runGPT<T>(
  systemPrompt: string,
  userPrompt: string,
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }
): Promise<AIResponse<T>> {
  const startTime = Date.now();
  const model = options?.model || 'gpt-4-turbo-preview';

  if (isDemoMode()) {
    return {
      success: true,
      data: {} as T,
      promptUsed: userPrompt,
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens ?? 4000,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    const data = JSON.parse(content) as T;

    logPrompt('GPT', model, userPrompt, content);

    return {
      success: true,
      data,
      promptUsed: userPrompt,
      tokensUsed: response.usage?.total_tokens,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      error: errorMessage,
      promptUsed: userPrompt,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Creative Director Brain - Generates creative concepts
 */
export async function runCreativeDirector(
  input: CreativeConceptInput
): Promise<AIResponse<CreativeConcept>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockCreativeConcept(input),
      promptUsed: JSON.stringify(input),
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `You are a senior Creative Director with 20+ years of experience creating award-winning podcast advertisements. You think like a storyteller, not a marketer. You understand that podcast ads work because of:
- Authentic storytelling
- Host-read believability
- Emotional pacing
- Natural speech rhythm
- Genuine belief transfer

Your job is to create advertising concepts that feel like recommendations from a trusted friend, not corporate messaging.

ALWAYS respond with valid JSON matching this exact structure:
{
  "coreBeliefToInstall": "The single belief the listener should walk away with",
  "emotionalJourneyArc": {
    "opening": "How the ad opens emotionally",
    "tension": "The problem/pain point that creates tension",
    "resolution": "How the product resolves this tension",
    "close": "The emotional state at the end"
  },
  "podcastNativeAngle": "Why this would feel natural in a podcast context",
  "hookStyle": "confession | curiosity | authority | contrast",
  "hookText": "The exact opening hook (first 3 seconds)",
  "visualMetaphor": {
    "concept": "A visual metaphor that captures the transformation",
    "description": "Detailed description of the visual",
    "emotionalIntent": "What emotion this visual evokes"
  },
  "scriptStructure": {
    "hook": "Opening hook beat",
    "problem": "Problem identification",
    "agitation": "Why the problem matters",
    "solution": "Product as the answer",
    "proof": "Why to believe it",
    "cta": "Call to action"
  }
}`;

  const userPrompt = `Create a podcast ad concept for:

Brand: ${input.brand}
Product: ${input.product}
Offer: ${input.offer}
Ideal Customer Profile: ${input.icp}
Price Point: ${input.pricePoint || 'Not specified'}
Primary Objection to Overcome: ${input.primaryObjection || 'Not specified'}
Desired Emotion: ${input.desiredEmotion}
Ad Length: ${input.adLength.replace('_', ' ').replace('SEC', ' seconds')}
Style: ${input.style === 'HOST_READ' ? 'Host-read (conversational, personal)' : 'Produced (polished, cinematic)'}

Think deeply about:
1. What belief, once installed, makes the purchase inevitable?
2. How can we make this feel like a personal recommendation?
3. What emotional journey creates genuine desire?
4. What hook stops the scroll in the first 3 seconds?
5. What visual metaphor captures the transformation?

Create a concept that a top podcast host would be proud to read.`;

  const response = await runGPT<CreativeConcept>(systemPrompt, userPrompt, {
    model: 'gpt-4-turbo-preview',
    temperature: 0.8,
    maxTokens: 2000,
  });

  return {
    ...response,
    latencyMs: Date.now() - startTime,
  };
}

/**
 * Feedback Rewrite - Takes QA feedback and rewrites the concept
 */
export async function runFeedbackRewrite(
  originalConcept: CreativeConcept,
  qaFeedback: QAOutput,
  iterationNum: number
): Promise<AIResponse<CreativeConcept>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockFeedbackRewrite(originalConcept, qaFeedback),
      promptUsed: JSON.stringify({ originalConcept, qaFeedback }),
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `You are a senior Creative Director reviewing feedback from your QA team. Your job is to:
1. Understand exactly what failed
2. Diagnose WHY it failed (not just what)
3. Rewrite the creative strategy to fix the specific issues
4. Maintain what was working while fixing what wasn't

You've been through ${iterationNum} iterations. Each iteration should be meaningfully better.

RESPOND WITH VALID JSON matching the CreativeConcept structure.`;

  const userPrompt = `Here is the original creative concept:
${JSON.stringify(originalConcept, null, 2)}

Here is the QA feedback (score: ${qaFeedback.overallScore}/100):

SPECIFIC FAILURES:
${qaFeedback.specificFailures.map((f, i) => `${i + 1}. ${f}`).join('\n')}

WHAT FEELS WRONG:
${qaFeedback.whatFeelsWrong}

SCORES BREAKDOWN:
- Trust: ${qaFeedback.scores.trust}/100
- Naturalness: ${qaFeedback.scores.naturalness}/100
- Hook Strength: ${qaFeedback.scores.hookStrength}/100
- Believability: ${qaFeedback.scores.believability}/100
- Conversion Intent: ${qaFeedback.scores.conversionIntent}/100

REWRITE GUIDANCE:
${qaFeedback.rewriteGuidance}

Now rewrite the creative concept to address these specific issues. Focus on:
1. If naturalness is low: make it more conversational, less corporate
2. If hook is weak: create a more compelling opening
3. If too salesy: pull back, add more story, delay the pitch
4. If belief isn't established: strengthen the "why" before the "what"
5. If transformation unclear: make the before/after more vivid

Output the complete revised creative concept.`;

  const response = await runGPT<CreativeConcept>(systemPrompt, userPrompt, {
    model: 'gpt-4-turbo-preview',
    temperature: 0.7,
    maxTokens: 2000,
  });

  return {
    ...response,
    latencyMs: Date.now() - startTime,
  };
}

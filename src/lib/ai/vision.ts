import OpenAI from 'openai';
import type { AIResponse, VisionAnalysisInput, VisionAnalysisOutput } from '@/types';
import { logPrompt, withRetry, isDemoMode } from './utils';
import { mockVisionAnalysis } from './mocks';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

/**
 * Vision Analysis - Prompt Extraction from Image
 *
 * Analyzes generated visual metaphor images to extract:
 * - Story narrative
 * - Emotional takeaway
 * - Underlying narrative
 * - Implied transformation
 * - Psychological analysis
 *
 * This feeds back into the creative process as refined input.
 */
export async function runVisionAnalysis(
  input: VisionAnalysisInput
): Promise<AIResponse<VisionAnalysisOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockVisionAnalysis(input),
      promptUsed: JSON.stringify(input.originalConcept),
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `You are an expert visual storyteller and psychologist who specializes in analyzing images for their narrative and emotional content.

Your task is to analyze an image that was generated as a visual metaphor for a podcast advertisement. Extract the deep meaning and convert it back into a refined creative prompt.

You understand:
- Visual storytelling principles
- Emotional psychology
- Narrative structure
- Transformation arcs
- Consumer psychology

RESPOND WITH JSON:
{
  "storyNarrative": "What story does this image tell at a glance?",
  "emotionalTakeaway": "What emotion does a viewer feel after seeing this?",
  "underlyingNarrative": "What deeper narrative structure is present?",
  "impliedTransformation": "What before/after transformation is implied?",
  "psychologicalAnalysis": "Why does this image work psychologically?",
  "refinedCreativePrompt": "A detailed creative prompt that captures the essence of this image for video generation"
}`;

  const userPrompt = `Analyze this visual metaphor image created for a podcast ad.

ORIGINAL CREATIVE CONCEPT:
Core Belief: ${input.originalConcept.coreBeliefToInstall}
Emotional Journey: ${JSON.stringify(input.originalConcept.emotionalJourneyArc)}
Visual Metaphor Intended: ${input.originalConcept.visualMetaphor.concept}
Hook: ${input.originalConcept.hookText}

Now analyze the image and extract:
1. What story does it communicate?
2. What is the emotional takeaway?
3. What is the underlying narrative?
4. What transformation is implied?
5. Why does it work psychologically?
6. Create a refined creative prompt that captures this for video generation.

The refined prompt should be specific enough to guide video generation while maintaining the emotional core.`;

  try {
    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: 'system', content: systemPrompt },
    ];

    // Build user message with image if available
    if (input.imageUrl) {
      messages.push({
        role: 'user',
        content: [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: input.imageUrl } },
        ],
      });
    } else if (input.imageData) {
      const base64Image = input.imageData.toString('base64');
      messages.push({
        role: 'user',
        content: [
          { type: 'text', text: userPrompt },
          {
            type: 'image_url',
            image_url: { url: `data:image/png;base64,${base64Image}` },
          },
        ],
      });
    } else {
      // No image available, analyze concept only
      messages.push({
        role: 'user',
        content: `${userPrompt}\n\nNote: No image available. Analyze based on the concept description only.`,
      });
    }

    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-vision-preview',
        messages,
        temperature: 0.7,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    const data = JSON.parse(content) as VisionAnalysisOutput;

    logPrompt('Vision', 'gpt-4-vision-preview', userPrompt, content);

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
 * Quick image analysis for scoring
 */
export async function analyzeImageForQA(
  imageUrl: string,
  expectedConcept: string
): Promise<AIResponse<{ relevanceScore: number; analysis: string }>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: { relevanceScore: 85, analysis: 'Image aligns well with concept.' },
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-vision-preview',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: `Rate how well this image matches the intended concept (0-100) and explain why.

Expected concept: ${expectedConcept}

RESPOND WITH JSON: { "relevanceScore": 0-100, "analysis": "explanation" }`,
              },
              { type: 'image_url', image_url: { url: imageUrl } },
            ],
          },
        ],
        max_tokens: 500,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    const data = JSON.parse(content);

    return {
      success: true,
      data,
      promptUsed: expectedConcept,
      tokensUsed: response.usage?.total_tokens,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }
}

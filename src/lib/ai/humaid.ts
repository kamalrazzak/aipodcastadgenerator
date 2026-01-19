import OpenAI from 'openai';
import type { AIResponse, HUMAIDInput, HUMAIDOutput } from '@/types';
import { logPrompt, withRetry, isDemoMode } from './utils';
import { mockHUMAIDOutput } from './mocks';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

/**
 * HUMAID - Human-like Script Naturalization
 *
 * Transforms structured script outlines into natural, spoken language.
 * Adds conversational imperfections, cadence markers, and emphasis notes.
 */
export async function runHUMAID(input: HUMAIDInput): Promise<AIResponse<HUMAIDOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockHUMAIDOutput(input),
      promptUsed: JSON.stringify(input),
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const adLengthSeconds = {
    THIRTY_SEC: 30,
    FORTY_FIVE_SEC: 45,
    SIXTY_SEC: 60,
  }[input.adLength];

  const wordsPerMinute = input.style === 'HOST_READ' ? 150 : 130;
  const targetWordCount = Math.floor((adLengthSeconds / 60) * wordsPerMinute);

  const systemPrompt = `You are HUMAID - a specialist in making written content sound naturally spoken. You understand the subtle differences between written language and spoken language.

Your expertise includes:
- Adding natural verbal fillers where appropriate ("you know", "I mean", "honestly")
- Creating rhythm through sentence length variation
- Adding conversational asides and personal touches
- Inserting natural pauses and breath marks
- Making contractions sound natural
- Adding emphasis where a real speaker would stress words

For ${input.style === 'HOST_READ' ? 'HOST-READ' : 'PRODUCED'} style:
${input.style === 'HOST_READ'
  ? '- Sound like a trusted friend sharing a recommendation\n- Use first-person experiences\n- Include personal asides\n- Vary energy levels naturally'
  : '- Sound polished but still human\n- Use vivid imagery\n- Maintain professional tone\n- Keep conversational warmth'}

TARGET: ~${targetWordCount} words for ${adLengthSeconds}-second read.

RESPOND WITH JSON:
{
  "naturalScript": "The full naturalized script text",
  "cadenceMarkers": [
    {"position": 0, "type": "pause|speed_up|slow_down|breath", "duration": "beat|half|full"}
  ],
  "emphasisNotes": [
    {"word": "word to emphasize", "position": 0, "type": "stress|soften|elongate"}
  ]
}`;

  const userPrompt = `Transform this structured script outline into natural, spoken language:

SCRIPT STRUCTURE:
Hook: ${input.scriptOutline.hook}
Problem: ${input.scriptOutline.problem}
Agitation: ${input.scriptOutline.agitation}
Solution: ${input.scriptOutline.solution}
Proof: ${input.scriptOutline.proof}
CTA: ${input.scriptOutline.cta}

OPENING HOOK (must use this exact hook or a natural variation):
"${input.hookText}"

EMOTIONAL INTENT: ${input.emotionalIntent}

Requirements:
1. The script must flow as one continuous piece
2. Add natural transitions between sections
3. Include subtle verbal markers of authenticity
4. The hook must grab attention in first 3 seconds
5. Build emotional momentum throughout
6. End with clear but natural call-to-action
7. Mark where pauses, emphasis, and pacing changes should occur

Make this sound like something a real podcast host would naturally say, not read.`;

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 2000,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    const data = JSON.parse(content) as HUMAIDOutput;

    logPrompt('HUMAID', 'gpt-4-turbo-preview', userPrompt, content);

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
 * Generate hook variations
 */
export async function generateHookVariations(
  originalHook: string,
  concept: { brand: string; product: string; desiredEmotion: string }
): Promise<AIResponse<string[]>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: [
        originalHook,
        `What if I told you ${concept.brand} could change everything?`,
        `Here's something most people don't know about ${concept.product}...`,
        `I wasn't going to mention this, but...`,
        `Okay, real talk for a second...`,
      ],
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `You are a copywriter specializing in podcast ad hooks. Generate 5 variations of the given hook, each using a different psychological approach:
1. Original style (refined)
2. Curiosity gap
3. Confession/vulnerability
4. Authority/expertise
5. Contrast/before-after

Each hook must:
- Be 10-15 words max
- Grab attention in 3 seconds
- Feel natural when spoken
- Avoid clichés and corporate speak

RESPOND WITH JSON: { "hooks": ["hook1", "hook2", "hook3", "hook4", "hook5"] }`;

  const userPrompt = `Original hook: "${originalHook}"
Brand: ${concept.brand}
Product: ${concept.product}
Desired emotion: ${concept.desiredEmotion}

Generate 5 distinct hook variations.`;

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.9,
        max_tokens: 500,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{"hooks":[]}';
    const data = JSON.parse(content) as { hooks: string[] };

    return {
      success: true,
      data: data.hooks,
      promptUsed: userPrompt,
      tokensUsed: response.usage?.total_tokens,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      promptUsed: userPrompt,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Generate CTA variations
 */
export async function generateCTAVariations(
  originalCTA: string,
  offer: string
): Promise<AIResponse<string[]>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: [
        originalCTA,
        `Head to the link in the show notes to get started.`,
        `Use my code at checkout - you'll thank me later.`,
      ],
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `Generate 3 CTA variations for a podcast ad. Each should:
- Sound natural when spoken
- Create urgency without being pushy
- Clearly state the action
- Feel like a friendly recommendation

RESPOND WITH JSON: { "ctas": ["cta1", "cta2", "cta3"] }`;

  const userPrompt = `Original CTA: "${originalCTA}"
Offer: ${offer}

Generate 3 distinct CTA variations.`;

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.8,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{"ctas":[]}';
    const data = JSON.parse(content) as { ctas: string[] };

    return {
      success: true,
      data: data.ctas,
      promptUsed: userPrompt,
      tokensUsed: response.usage?.total_tokens,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      promptUsed: userPrompt,
      latencyMs: Date.now() - startTime,
    };
  }
}

import OpenAI from 'openai';
import type { AIResponse, QAInput, QAOutput } from '@/types';
import { logPrompt, withRetry, isDemoMode } from './utils';
import { mockQAOutput } from './mocks';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '',
});

const QA_THRESHOLD = parseInt(process.env.QA_THRESHOLD || '85', 10);

/**
 * Creative QA Agent
 *
 * Evaluates podcast ads like a senior Creative Director critic.
 * Provides detailed scoring, feedback, and rewrite guidance.
 */
export async function runCreativeQA(input: QAInput): Promise<AIResponse<QAOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockQAOutput(input),
      promptUsed: JSON.stringify(input),
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `You are a senior Creative Director with expertise in podcast advertising. You've reviewed thousands of podcast ads and know exactly what makes one succeed or fail.

Your job is to critically evaluate podcast ad scripts with brutal honesty. You're not here to be nice - you're here to make the ad better.

You evaluate based on:
1. AUTHENTICITY - Does it feel like something a host would actually say?
2. TRUST - Does it build genuine belief before asking for action?
3. NATURALNESS - Does it flow like conversation, not copy?
4. HOOK STRENGTH - Does the first 3 seconds grab attention?
5. TRANSFORMATION - Is the before/after clear and compelling?
6. CONVERSION - Does it create desire to act?

Be specific in your criticism. "It's too salesy" is useless.
"The transition from problem to solution feels rushed - there's no moment where the listener can relate to the pain before being pitched" is useful.

SCORING GUIDE:
90-100: Ready to ship. Would perform well.
80-89: Good foundation. Needs minor refinement.
70-79: Has potential. Needs meaningful revision.
60-69: Significant issues. Needs major rewrite.
Below 60: Fundamentally flawed. Start over.

RESPOND WITH JSON matching this structure:
{
  "overallScore": 0-100,
  "scores": {
    "trust": 0-100,
    "naturalness": 0-100,
    "hookStrength": 0-100,
    "believability": 0-100,
    "conversionIntent": 0-100
  },
  "checks": {
    "feelsLikePodcastAd": true/false,
    "wouldHostSayThis": true/false,
    "tooSalesy": true/false,
    "beliefEstablished": true/false,
    "hookStrongFirst3Sec": true/false,
    "transformationClear": true/false
  },
  "specificFailures": ["failure 1", "failure 2"],
  "whatFeelsWrong": "Detailed explanation of the core issue",
  "rewriteGuidance": "Specific, actionable guidance for improvement",
  "passed": true/false
}`;

  const styleContext = input.style === 'HOST_READ'
    ? 'This is a HOST-READ ad - it should sound like a personal recommendation from a trusted friend.'
    : 'This is a PRODUCED ad - it should sound polished but still human and relatable.';

  const userPrompt = `Evaluate this podcast ad script:

---SCRIPT START---
${input.script}
---SCRIPT END---

CREATIVE CONCEPT:
Core Belief: ${input.concept.coreBeliefToInstall}
Hook Style: ${input.concept.hookStyle}
Intended Emotional Journey: ${JSON.stringify(input.concept.emotionalJourneyArc)}
Podcast-Native Angle: ${input.concept.podcastNativeAngle}

STYLE: ${styleContext}

${input.videoUrl ? `VIDEO REFERENCE: ${input.videoUrl}` : ''}

QUALITY THRESHOLD: ${QA_THRESHOLD}/100

Evaluate with the critical eye of a Creative Director who cares about results.
Be specific about what works and what doesn't.
If score is below ${QA_THRESHOLD}, provide detailed rewrite guidance.`;

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.6, // Lower temperature for more consistent evaluation
        max_tokens: 2000,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    let data = JSON.parse(content) as QAOutput;

    // Ensure passed flag is set correctly based on threshold
    data.passed = data.overallScore >= QA_THRESHOLD;

    logPrompt('QA', 'gpt-4-turbo-preview', userPrompt, content);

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
 * Quick pass/fail check for early termination
 */
export async function quickQACheck(
  script: string
): Promise<AIResponse<{ pass: boolean; majorIssue?: string }>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: { pass: true },
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  const systemPrompt = `You are a podcast ad quality checker. Do a quick pass/fail check.
RESPOND WITH JSON: { "pass": true/false, "majorIssue": "only if failed" }`;

  const userPrompt = `Quick check this script for obvious issues:
${script}

Fail if:
- Obviously corporate/robotic language
- Missing clear hook in first sentence
- No clear call-to-action
- Longer than ~200 words (too long for typical podcast ad)
- Contains clichés like "game-changer", "revolutionary", etc.`;

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.3,
        max_tokens: 200,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    const data = JSON.parse(content);

    return {
      success: true,
      data,
      promptUsed: userPrompt,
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

/**
 * Compare two script versions
 */
export async function compareScripts(
  scriptA: string,
  scriptB: string
): Promise<AIResponse<{ winner: 'A' | 'B' | 'TIE'; reason: string }>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: { winner: 'B', reason: 'Script B has stronger hook and more natural flow.' },
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  try {
    const response = await withRetry(async () => {
      return openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages: [
          {
            role: 'system',
            content: 'Compare two podcast ad scripts. Pick the better one. RESPOND WITH JSON: { "winner": "A"|"B"|"TIE", "reason": "why" }',
          },
          {
            role: 'user',
            content: `SCRIPT A:\n${scriptA}\n\nSCRIPT B:\n${scriptB}\n\nWhich is better for a podcast ad?`,
          },
        ],
        temperature: 0.5,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      });
    });

    const content = response.choices[0]?.message?.content || '{}';
    const data = JSON.parse(content);

    return {
      success: true,
      data,
      promptUsed: '',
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

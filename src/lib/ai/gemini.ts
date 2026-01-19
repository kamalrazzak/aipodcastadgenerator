import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AIResponse, ImageGenerationInput, ImageGenerationOutput } from '@/types';
import { logPrompt, withRetry, isDemoMode } from './utils';
import { mockImageGeneration } from './mocks';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '');

/**
 * Gemini Image Generation
 *
 * Creates visual metaphor images that serve as "thinking tools" for the creative process.
 * Uses Gemini's native image generation capabilities.
 */
export async function runGeminiImage(
  input: ImageGenerationInput
): Promise<AIResponse<ImageGenerationOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockImageGeneration(input),
      promptUsed: JSON.stringify(input),
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const emotionToVisualStyle: Record<string, string> = {
    TRUST: 'warm, golden light, soft focus, intimate composition',
    URGENCY: 'dynamic angles, high contrast, bold colors, motion blur',
    CURIOSITY: 'mysterious lighting, partial reveal, depth of field, intrigue',
    RELIEF: 'serene atmosphere, open space, calming blues and greens, peaceful',
    EXCITEMENT: 'vibrant colors, energetic composition, bright highlights, dynamic',
  };

  const visualStyle = emotionToVisualStyle[input.desiredEmotion] || 'professional, clean, modern';

  const imagePrompt = `Create a powerful visual metaphor for a podcast advertisement.

Concept: ${input.visualMetaphor.concept}
Description: ${input.visualMetaphor.description}
Emotional intent: ${input.visualMetaphor.emotionalIntent}

Visual style: ${visualStyle}

Requirements:
- Cinematic, high production quality
- 16:9 aspect ratio, landscape orientation
- No text, logos, or branded elements
- Focus on human emotion and transformation
- Visually striking and memorable
- Evoke ${input.desiredEmotion.toLowerCase()} through composition and lighting`;

  try {
    let imageUrl: string | undefined;
    let imageData: Buffer | undefined;

    // Try using the Imagen API first (most reliable for image generation)
    console.log('[Gemini] Generating image with Imagen API...');
    const imagenResult = await generateWithImagen(imagePrompt);
    if (imagenResult.success && imagenResult.imageUrl) {
      imageUrl = imagenResult.imageUrl;
      imageData = imagenResult.imageData;
    }

    // If Imagen fails, try Gemini 2.0 Flash with image generation
    if (!imageUrl) {
      console.log('[Gemini] Imagen failed, trying Gemini 2.0 Flash...');

      const model = genAI.getGenerativeModel({
        model: 'gemini-2.0-flash-exp',
      });

      const result = await withRetry(async () => {
        return model.generateContent(imagePrompt);
      });

      const response = result.response;

      // Check for inline image data in the response
      if (response.candidates && response.candidates[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          const partAny = part as any;
          if (partAny.inlineData) {
            const inlineData = partAny.inlineData;
            if (inlineData.mimeType?.startsWith('image/')) {
              imageData = Buffer.from(inlineData.data, 'base64');
              imageUrl = `data:${inlineData.mimeType};base64,${inlineData.data}`;
              break;
            }
          }
        }
      }
    }

    logPrompt('Gemini', 'imagen-4.0-generate-001', imagePrompt, imageUrl ? 'Image generated' : 'No image');

    return {
      success: true,
      data: {
        imageUrl,
        imageData,
        promptUsed: imagePrompt,
        metaphorType: input.visualMetaphor.concept,
        conceptExplanation: input.visualMetaphor.description,
      },
      promptUsed: imagePrompt,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Gemini] Image generation error:', errorMessage);
    return {
      success: false,
      error: errorMessage,
      promptUsed: imagePrompt,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Generate image using Google's Imagen API
 */
async function generateWithImagen(prompt: string): Promise<{
  success: boolean;
  imageUrl?: string;
  imageData?: Buffer;
  error?: string;
}> {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    return { success: false, error: 'Google AI API key not configured' };
  }

  try {
    // Use the Imagen 3 model via REST API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-001:predict?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: {
            sampleCount: 1,
            aspectRatio: '16:9',
            personGeneration: 'allow_adult',
            safetySetting: 'block_few',
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Imagen] API error:', errorText);
      return { success: false, error: `Imagen API error: ${response.status}` };
    }

    const data = await response.json();

    if (data.predictions && data.predictions[0]?.bytesBase64Encoded) {
      const base64Data = data.predictions[0].bytesBase64Encoded;
      const imageData = Buffer.from(base64Data, 'base64');
      const imageUrl = `data:image/png;base64,${base64Data}`;

      return { success: true, imageUrl, imageData };
    }

    return { success: false, error: 'No image data in response' };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Imagen] Error:', errorMessage);
    return { success: false, error: errorMessage };
  }
}

/**
 * Enhanced prompt generation for image creation
 * Can be used with external image generation services
 */
export async function generateImagePrompt(
  concept: string,
  emotion: string,
  context: string
): Promise<AIResponse<string>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: `A powerful visual metaphor showing ${concept}, rendered in a ${emotion} style with ${context} elements. Cinematic lighting, professional photography, emotionally evocative.`,
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-pro' });

    const result = await withRetry(async () => {
      return model.generateContent(`
        Create an optimized image generation prompt for:

        Concept: ${concept}
        Emotion: ${emotion}
        Context: ${context}

        The prompt should:
        1. Be specific and visual
        2. Include lighting, composition, and mood details
        3. Avoid clichés
        4. Be 50-100 words
        5. Result in a striking, memorable image

        Output ONLY the prompt, nothing else.
      `);
    });

    const prompt = result.response.text();

    return {
      success: true,
      data: prompt,
      promptUsed: `concept: ${concept}, emotion: ${emotion}`,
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

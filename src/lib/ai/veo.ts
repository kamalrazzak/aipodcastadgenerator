import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AIResponse, VideoGenerationInput, VideoGenerationOutput } from '@/types';
import { logPrompt, isDemoMode } from './utils';
import { mockVideoGeneration } from './mocks';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY || '');

/**
 * Google Veo Video Generation
 *
 * Generates short-form video ads using Google's Veo model.
 * Supports 4-8 second videos at 720p/1080p/4K resolution.
 */
export async function runVeo(
  input: VideoGenerationInput
): Promise<AIResponse<VideoGenerationOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: mockVideoGeneration(input),
      promptUsed: input.refinedPrompt,
      tokensUsed: 0,
      latencyMs: Date.now() - startTime,
    };
  }

  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      data: {
        status: 'failed',
        errorMessage: 'Google AI API key not configured. Add GOOGLE_AI_API_KEY to your .env file.',
      },
      error: 'Google AI API key not configured',
      promptUsed: input.refinedPrompt,
      latencyMs: Date.now() - startTime,
    };
  }

  // Map ad length to video duration (Veo supports 4, 6, or 8 seconds)
  const durationSeconds = {
    THIRTY_SEC: 8,
    FORTY_FIVE_SEC: 8,
    SIXTY_SEC: 8,
  }[input.adLength];

  const pacingDescription = {
    slow: 'Slow, contemplative pacing with longer shots and gentle transitions',
    medium: 'Balanced pacing with natural rhythm and smooth transitions',
    fast: 'Dynamic pacing with quick cuts and energetic transitions',
  }[input.visualPacing];

  // Build the video prompt
  const videoPrompt = `${input.refinedPrompt}

Visual style: Cinematic, high production quality, emotionally resonant.
Pacing: ${pacingDescription}
Emotional arc: ${input.emotionalArc}
Narrative beats: ${input.narrativeBeats.slice(0, 3).join('. ')}.
End with: ${input.ctaMoment}

Camera work: Smooth, professional movement. Mix of wide establishing shots and intimate close-ups.
Lighting: Natural, warm lighting that evokes trust and authenticity.
Color grading: Rich, cinematic tones.`;

  try {
    // Start video generation using Veo API (predictLongRunning for async generation)
    const generateResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          instances: [
            {
              prompt: videoPrompt,
            },
          ],
          parameters: {
            aspectRatio: '16:9',
            durationSeconds: Math.max(5, Math.min(8, durationSeconds || 8)), // Must be between 5-8
            sampleCount: 1,
          },
        }),
      }
    );

    if (!generateResponse.ok) {
      const errorText = await generateResponse.text();
      console.error('[Veo] API error:', errorText);
      throw new Error(`Veo API error: ${generateResponse.status} - ${errorText}`);
    }

    const generateData = await generateResponse.json();

    logPrompt('Veo', 'veo-2.0-generate-001', videoPrompt, JSON.stringify(generateData));

    // Check if we got an operation name (async generation)
    if (generateData.name) {
      // Poll for completion
      const result = await pollVeoOperation(generateData.name, apiKey);
      return {
        success: true,
        data: {
          videoUrl: result.videoUrl,
          thumbnailUrl: result.thumbnailUrl,
          status: 'completed',
        },
        promptUsed: videoPrompt,
        latencyMs: Date.now() - startTime,
      };
    }

    // Direct response with video data
    if (generateData.predictions && generateData.predictions[0]) {
      const prediction = generateData.predictions[0];
      let videoUrl: string | undefined;
      let thumbnailUrl: string | undefined;

      if (prediction.bytesBase64Encoded) {
        videoUrl = `data:video/mp4;base64,${prediction.bytesBase64Encoded}`;
      } else if (prediction.gcsUri) {
        videoUrl = prediction.gcsUri;
      }

      if (prediction.thumbnailBytesBase64Encoded) {
        thumbnailUrl = `data:image/png;base64,${prediction.thumbnailBytesBase64Encoded}`;
      }

      return {
        success: true,
        data: {
          videoUrl,
          thumbnailUrl,
          status: 'completed',
        },
        promptUsed: videoPrompt,
        latencyMs: Date.now() - startTime,
      };
    }

    // If using the newer generateVideos method, handle differently
    if (generateData.videos && generateData.videos[0]) {
      const video = generateData.videos[0];
      return {
        success: true,
        data: {
          videoUrl: video.uri || video.videoUri,
          thumbnailUrl: video.thumbnailUri,
          status: 'completed',
        },
        promptUsed: videoPrompt,
        latencyMs: Date.now() - startTime,
      };
    }

    // No video in response - return with 'generating' status
    return {
      success: true,
      data: {
        status: 'generating',
      },
      promptUsed: videoPrompt,
      latencyMs: Date.now() - startTime,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Veo] Video generation failed:', errorMessage);

    return {
      success: false,
      data: {
        status: 'failed',
        errorMessage,
      },
      error: errorMessage,
      promptUsed: videoPrompt,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Poll Veo API for operation completion
 */
async function pollVeoOperation(
  operationName: string,
  apiKey: string,
  maxAttempts = 72, // 6 minutes at 5-second intervals
  intervalMs = 5000
): Promise<{ videoUrl?: string; thumbnailUrl?: string }> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    console.log(`[Veo] Polling operation (attempt ${attempt + 1}/${maxAttempts})...`);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${apiKey}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to check operation status: ${response.status}`);
    }

    const operation = await response.json();

    if (operation.done) {
      if (operation.error) {
        throw new Error(operation.error.message || 'Video generation failed');
      }

      const result = operation.response || operation.result;
      if (result) {
        // Extract video URL from generateVideoResponse structure
        if (result.generateVideoResponse?.generatedSamples?.[0]?.video?.uri) {
          return {
            videoUrl: result.generateVideoResponse.generatedSamples[0].video.uri,
            thumbnailUrl: undefined,
          };
        }
        // Extract video URL from videos array
        if (result.videos && result.videos[0]) {
          return {
            videoUrl: result.videos[0].uri || result.videos[0].videoUri,
            thumbnailUrl: result.videos[0].thumbnailUri,
          };
        }
        // Extract from predictions
        if (result.predictions && result.predictions[0]) {
          const prediction = result.predictions[0];
          return {
            videoUrl: prediction.gcsUri || (prediction.bytesBase64Encoded ? `data:video/mp4;base64,${prediction.bytesBase64Encoded}` : undefined),
            thumbnailUrl: prediction.thumbnailUri,
          };
        }
      }
      return {};
    }

    // Still processing, wait and retry
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error('Video generation timed out after 6 minutes');
}

/**
 * Check video generation status (for async generation)
 */
export async function checkVeoStatus(
  operationName: string
): Promise<AIResponse<VideoGenerationOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: {
        videoUrl: `https://demo.example.com/videos/${operationName}.mp4`,
        thumbnailUrl: `https://demo.example.com/thumbnails/${operationName}.jpg`,
        status: 'completed',
      },
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: 'Google AI API key not configured',
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${apiKey}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to check operation status: ${response.status}`);
    }

    const operation = await response.json();

    if (operation.done) {
      if (operation.error) {
        return {
          success: false,
          data: {
            status: 'failed',
            errorMessage: operation.error.message || 'Video generation failed',
          },
          error: operation.error.message,
          promptUsed: '',
          latencyMs: Date.now() - startTime,
        };
      }

      const result = operation.response || operation.result;
      let videoUrl: string | undefined;
      let thumbnailUrl: string | undefined;

      // Extract from generateVideoResponse structure
      if (result?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri) {
        videoUrl = result.generateVideoResponse.generatedSamples[0].video.uri;
      } else if (result?.videos?.[0]) {
        videoUrl = result.videos[0].uri || result.videos[0].videoUri;
        thumbnailUrl = result.videos[0].thumbnailUri;
      }

      return {
        success: true,
        data: {
          videoUrl,
          thumbnailUrl,
          status: 'completed',
        },
        promptUsed: '',
        latencyMs: Date.now() - startTime,
      };
    }

    // Still processing
    return {
      success: true,
      data: {
        status: 'generating',
      },
      promptUsed: '',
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
 * Generate video with image as input (image-to-video)
 */
export async function generateVideoFromImage(
  imageUrl: string,
  prompt: string,
  durationSeconds: number = 8
): Promise<AIResponse<VideoGenerationOutput>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    return {
      success: true,
      data: {
        videoUrl: `https://demo.example.com/videos/from-image-${Date.now()}.mp4`,
        thumbnailUrl: imageUrl,
        status: 'completed',
      },
      promptUsed: prompt,
      latencyMs: Date.now() - startTime,
    };
  }

  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    return {
      success: false,
      error: 'Google AI API key not configured',
      promptUsed: prompt,
      latencyMs: Date.now() - startTime,
    };
  }

  try {
    // Prepare image data
    let imageData: string;
    let mimeType: string = 'image/png';

    if (imageUrl.startsWith('data:')) {
      // Extract base64 from data URL
      const matches = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (matches) {
        mimeType = matches[1];
        imageData = matches[2];
      } else {
        throw new Error('Invalid image data URL');
      }
    } else {
      // Fetch image from URL and convert to base64
      const imageResponse = await fetch(imageUrl);
      const imageBuffer = await imageResponse.arrayBuffer();
      imageData = Buffer.from(imageBuffer).toString('base64');
      mimeType = imageResponse.headers.get('content-type') || 'image/png';
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/veo-2.0-generate-001:predictLongRunning?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          instances: [
            {
              prompt,
              image: {
                bytesBase64Encoded: imageData,
                mimeType,
              },
            },
          ],
          parameters: {
            aspectRatio: '16:9',
            durationSeconds: Math.max(5, Math.min(8, durationSeconds || 8)),
            sampleCount: 1,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Veo image-to-video API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    // Handle async operation
    if (data.name) {
      const result = await pollVeoOperation(data.name, apiKey);
      return {
        success: true,
        data: {
          videoUrl: result.videoUrl,
          thumbnailUrl: result.thumbnailUrl || imageUrl,
          status: 'completed',
        },
        promptUsed: prompt,
        latencyMs: Date.now() - startTime,
      };
    }

    return {
      success: true,
      data: {
        status: 'generating',
      },
      promptUsed: prompt,
      latencyMs: Date.now() - startTime,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return {
      success: false,
      data: {
        status: 'failed',
        errorMessage,
      },
      error: errorMessage,
      promptUsed: prompt,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Generate video with multiple style variations
 */
export async function generateVideoVariations(
  baseInput: VideoGenerationInput,
  styles: ('cinematic' | 'documentary' | 'animated' | 'minimalist')[]
): Promise<AIResponse<VideoGenerationOutput[]>> {
  const startTime = Date.now();

  if (isDemoMode()) {
    const variations = styles.map((style, i) => ({
      videoUrl: `https://demo.example.com/videos/variation-${i}.mp4`,
      thumbnailUrl: `https://demo.example.com/thumbnails/variation-${i}.jpg`,
      status: 'completed' as const,
    }));

    return {
      success: true,
      data: variations,
      promptUsed: '',
      latencyMs: Date.now() - startTime,
    };
  }

  // Generate variations by modifying the prompt for each style
  const stylePrompts: Record<string, string> = {
    cinematic: 'Cinematic, dramatic lighting, film-like quality, wide aspect ratio',
    documentary: 'Documentary style, natural lighting, authentic feel, handheld camera',
    animated: 'Stylized animation, vibrant colors, creative motion graphics',
    minimalist: 'Minimalist aesthetic, clean lines, subtle movements, white space',
  };

  try {
    const results = await Promise.all(
      styles.map(async (style) => {
        const styledInput = {
          ...baseInput,
          refinedPrompt: `${baseInput.refinedPrompt}. Style: ${stylePrompts[style]}`,
        };
        return runVeo(styledInput);
      })
    );

    const successfulResults = results
      .filter((r) => r.success && r.data)
      .map((r) => r.data!);

    return {
      success: successfulResults.length > 0,
      data: successfulResults,
      promptUsed: '',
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

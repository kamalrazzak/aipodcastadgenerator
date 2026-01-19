import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { queueGeneration, queueQA, isQueueAvailable } from '@/lib/queue';
import { runCreativeDirector } from '@/lib/ai/gpt';
import { runHUMAID } from '@/lib/ai/humaid';
import { runGeminiImage } from '@/lib/ai/gemini';
import { runVisionAnalysis } from '@/lib/ai/vision';
import { runVeo } from '@/lib/ai/veo';
import { runCreativeQA } from '@/lib/ai/qa';
import type {
  CreativeConceptInput,
  CreativeConcept,
  HUMAIDOutput,
  ImageGenerationOutput,
  VisionAnalysisOutput,
  VideoGenerationOutput,
  QAOutput,
  Emotion,
  AdLength,
  AdStyle,
} from '@/types';

/**
 * Run the full pipeline synchronously (for local dev without Redis)
 */
async function runFullPipeline(projectId: string): Promise<{
  success: boolean;
  qaScore?: number;
  qaPassed?: boolean;
  error?: string;
}> {
  const project = await prisma.adProject.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    return { success: false, error: 'Project not found' };
  }

  let iteration = await prisma.adIteration.findFirst({
    where: { projectId, iterationNum: 1 },
  });

  if (!iteration) {
    iteration = await prisma.adIteration.create({
      data: {
        projectId,
        iterationNum: 1,
        status: 'PENDING',
      },
    });
  }

  try {
    // ============================================
    // Stage 1: Creative Director
    // ============================================
    console.log('[Pipeline] Stage 1: Creative Director');
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'CONCEPT_GENERATING' },
    });

    const conceptInput: CreativeConceptInput = {
      brand: project.brand,
      product: project.product,
      offer: project.offer,
      icp: project.icp,
      pricePoint: project.pricePoint || undefined,
      primaryObjection: project.primaryObjection || undefined,
      desiredEmotion: project.desiredEmotion as Emotion,
      adLength: project.adLength as AdLength,
      style: project.style as AdStyle,
    };

    const conceptResult = await runCreativeDirector(conceptInput);
    if (!conceptResult.success || !conceptResult.data) {
      throw new Error(`Creative Director failed: ${conceptResult.error}`);
    }

    const concept: CreativeConcept = conceptResult.data;
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: {
        status: 'CONCEPT_GENERATED',
        concept: JSON.stringify(concept),
      },
    });

    // Log prompt chain
    await prisma.promptChain.create({
      data: {
        projectId,
        chainOrder: 1,
        stage: 'CREATIVE_DIRECTOR',
        provider: 'GPT',
        model: 'gpt-4-turbo-preview',
        promptInput: conceptResult.promptUsed,
        promptOutput: JSON.stringify(concept),
        tokensUsed: conceptResult.tokensUsed,
        latencyMs: conceptResult.latencyMs,
      },
    });

    // ============================================
    // Stage 2: HUMAID Script
    // ============================================
    console.log('[Pipeline] Stage 2: HUMAID Script');
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'SCRIPT_GENERATING' },
    });

    const scriptResult = await runHUMAID({
      scriptOutline: concept.scriptStructure,
      emotionalIntent: concept.emotionalJourneyArc.opening,
      adLength: project.adLength as AdLength,
      style: project.style as AdStyle,
      hookText: concept.hookText,
    });

    if (!scriptResult.success || !scriptResult.data) {
      throw new Error(`HUMAID failed: ${scriptResult.error}`);
    }

    const script: HUMAIDOutput = scriptResult.data;

    await prisma.scriptVersion.create({
      data: {
        iterationId: iteration.id,
        versionNum: 1,
        stage: 'HUMANIZED',
        content: script.naturalScript,
        cadenceMarkers: JSON.stringify(script.cadenceMarkers),
        emphasisNotes: JSON.stringify(script.emphasisNotes),
        source: 'HUMAID',
        promptUsed: scriptResult.promptUsed,
      },
    });

    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'SCRIPT_DRAFT' },
    });

    await prisma.promptChain.create({
      data: {
        projectId,
        chainOrder: 2,
        stage: 'HUMAID_SCRIPT',
        provider: 'HUMAID',
        model: 'gpt-4-turbo-preview',
        promptInput: scriptResult.promptUsed,
        promptOutput: JSON.stringify(script),
        tokensUsed: scriptResult.tokensUsed,
        latencyMs: scriptResult.latencyMs,
      },
    });

    // ============================================
    // Stage 3: Gemini Image Generation (Optional)
    // ============================================
    console.log('[Pipeline] Stage 3: Gemini Image Generation');
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'IMAGE_GENERATING' },
    });

    let image: ImageGenerationOutput | null = null;
    let vision: VisionAnalysisOutput | null = null;
    let refinedPrompt: string;

    const imageResult = await runGeminiImage({
      visualMetaphor: concept.visualMetaphor,
      brand: project.brand,
      desiredEmotion: project.desiredEmotion as Emotion,
    });

    if (imageResult.success && imageResult.data?.imageUrl) {
      image = imageResult.data;

      await prisma.imageVersion.create({
        data: {
          iterationId: iteration.id,
          versionNum: 1,
          imageUrl: image.imageUrl,
          imageData: image.imageData,
          promptUsed: image.promptUsed,
          metaphorType: image.metaphorType,
          conceptExplanation: image.conceptExplanation,
        },
      });

      await prisma.adIteration.update({
        where: { id: iteration.id },
        data: { status: 'IMAGE_GENERATED' },
      });

      await prisma.promptChain.create({
        data: {
          projectId,
          chainOrder: 3,
          stage: 'GEMINI_IMAGE',
          provider: 'Gemini',
          model: 'imagen-4.0-generate-001',
          promptInput: imageResult.promptUsed,
          promptOutput: JSON.stringify(image),
          latencyMs: imageResult.latencyMs,
        },
      });

      // ============================================
      // Stage 4: Vision Analysis (if image available)
      // ============================================
      console.log('[Pipeline] Stage 4: Vision Analysis');
      await prisma.adIteration.update({
        where: { id: iteration.id },
        data: { status: 'VISION_ANALYZING' },
      });

      const visionResult = await runVisionAnalysis({
        imageUrl: image.imageUrl,
        imageData: image.imageData,
        originalConcept: concept,
      });

      if (visionResult.success && visionResult.data) {
        vision = visionResult.data;

        await prisma.imageVersion.updateMany({
          where: { iterationId: iteration.id, versionNum: 1 },
          data: {
            extractedNarrative: vision.storyNarrative,
            extractedEmotion: vision.emotionalTakeaway,
            extractedTransformation: vision.impliedTransformation,
            psychologicalAnalysis: vision.psychologicalAnalysis,
            refinedCreativePrompt: vision.refinedCreativePrompt,
          },
        });

        await prisma.promptChain.create({
          data: {
            projectId,
            chainOrder: 4,
            stage: 'VISION_ANALYSIS',
            provider: 'GPT-Vision',
            model: 'gpt-4-vision-preview',
            promptInput: visionResult.promptUsed,
            promptOutput: JSON.stringify(vision),
            tokensUsed: visionResult.tokensUsed,
            latencyMs: visionResult.latencyMs,
          },
        });

        refinedPrompt = vision.refinedCreativePrompt;
      } else {
        console.log('[Pipeline] Vision analysis failed, using concept description');
        refinedPrompt = `${concept.visualMetaphor.description}. Emotional intent: ${concept.visualMetaphor.emotionalIntent}. Core belief: ${concept.coreBeliefToInstall}`;
      }

      await prisma.adIteration.update({
        where: { id: iteration.id },
        data: { status: 'VISION_ANALYZED' },
      });
    } else {
      // Image generation failed - skip image/vision and use concept directly
      console.log('[Pipeline] Image generation failed or unavailable, skipping to video');
      console.log('[Pipeline] Error:', imageResult.error);

      await prisma.adIteration.update({
        where: { id: iteration.id },
        data: { status: 'IMAGE_SKIPPED' },
      });

      // Create refined prompt from concept
      refinedPrompt = `${concept.visualMetaphor.description}. Emotional intent: ${concept.visualMetaphor.emotionalIntent}. Core belief: ${concept.coreBeliefToInstall}. Hook: ${concept.hookText}`;
    }

    // ============================================
    // Stage 5: Google Veo Video Generation
    // ============================================
    console.log('[Pipeline] Stage 5: Google Veo Video Generation');
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'VIDEO_GENERATING' },
    });

    const videoResult = await runVeo({
      refinedPrompt,
      narrativeBeats: [
        concept.emotionalJourneyArc.opening,
        concept.emotionalJourneyArc.tension,
        concept.emotionalJourneyArc.resolution,
        concept.emotionalJourneyArc.close,
      ],
      visualPacing: 'medium',
      emotionalArc: `${concept.emotionalJourneyArc.opening} → ${concept.emotionalJourneyArc.close}`,
      ctaMoment: concept.scriptStructure.cta,
      adLength: project.adLength as AdLength,
    });

    let video: VideoGenerationOutput | null = null;

    if (videoResult.success && videoResult.data) {
      video = videoResult.data;

      await prisma.videoVersion.create({
        data: {
          iterationId: iteration.id,
          versionNum: 1,
          videoUrl: video.videoUrl,
          thumbnailUrl: video.thumbnailUrl,
          promptUsed: videoResult.promptUsed,
          narrativeBeats: JSON.stringify([
            concept.emotionalJourneyArc.opening,
            concept.emotionalJourneyArc.tension,
            concept.emotionalJourneyArc.resolution,
            concept.emotionalJourneyArc.close,
          ]),
          visualPacing: 'medium',
          emotionalArc: `${concept.emotionalJourneyArc.opening} → ${concept.emotionalJourneyArc.close}`,
          ctaMoment: concept.scriptStructure.cta,
          status: video.status === 'completed' ? 'COMPLETED' : 'GENERATING',
          errorMessage: video.errorMessage,
        },
      });

      await prisma.adIteration.update({
        where: { id: iteration.id },
        data: { status: 'VIDEO_GENERATED' },
      });

      await prisma.promptChain.create({
        data: {
          projectId,
          chainOrder: 5,
          stage: 'VEO_VIDEO',
          provider: 'Google Veo',
          model: 'veo-2.0-generate-001',
          promptInput: videoResult.promptUsed,
          promptOutput: JSON.stringify(video),
          latencyMs: videoResult.latencyMs,
        },
      });
    } else {
      // Video generation failed - continue to QA with just the script
      console.log('[Pipeline] Video generation failed or unavailable, continuing to QA');
      console.log('[Pipeline] Error:', videoResult.error);

      await prisma.adIteration.update({
        where: { id: iteration.id },
        data: { status: 'VIDEO_SKIPPED' },
      });
    }

    // ============================================
    // Stage 6: Creative QA
    // ============================================
    console.log('[Pipeline] Stage 6: Creative QA');
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'QA_RUNNING' },
    });

    const qaResult = await runCreativeQA({
      script: script.naturalScript,
      concept,
      videoUrl: video?.videoUrl,
      style: project.style as AdStyle,
    });

    if (!qaResult.success || !qaResult.data) {
      throw new Error(`Creative QA failed: ${qaResult.error}`);
    }

    const qa: QAOutput = qaResult.data;

    await prisma.qAResult.create({
      data: {
        iterationId: iteration.id,
        overallScore: qa.overallScore,
        trustScore: qa.scores.trust,
        naturalnessScore: qa.scores.naturalness,
        hookStrength: qa.scores.hookStrength,
        believability: qa.scores.believability,
        conversionIntent: qa.scores.conversionIntent,
        feelsLikePodcastAd: qa.checks.feelsLikePodcastAd,
        wouldHostSayThis: qa.checks.wouldHostSayThis,
        tooSalesy: qa.checks.tooSalesy,
        beliefEstablished: qa.checks.beliefEstablished,
        hookStrongFirst3Sec: qa.checks.hookStrongFirst3Sec,
        transformationClear: qa.checks.transformationClear,
        specificFailures: JSON.stringify(qa.specificFailures),
        whatFeelsWrong: qa.whatFeelsWrong,
        rewriteGuidance: qa.rewriteGuidance,
        passed: qa.passed,
      },
    });

    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: {
        status: qa.passed ? 'QA_PASSED' : 'QA_FAILED',
        qaScore: qa.overallScore,
        qaFeedback: JSON.stringify({
          scores: qa.scores,
          checks: qa.checks,
          passed: qa.passed,
          feedback: qa.whatFeelsWrong,
        }),
      },
    });

    await prisma.promptChain.create({
      data: {
        projectId,
        chainOrder: 6,
        stage: 'CREATIVE_QA',
        provider: 'GPT',
        model: 'gpt-4-turbo-preview',
        promptInput: qaResult.promptUsed,
        promptOutput: JSON.stringify(qa),
        tokensUsed: qaResult.tokensUsed,
        latencyMs: qaResult.latencyMs,
      },
    });

    // Update project with final outputs
    await prisma.adProject.update({
      where: { id: projectId },
      data: {
        status: qa.passed ? 'FINAL' : 'DRAFT',
        finalScript: script.naturalScript,
        creativeRationale: concept.podcastNativeAngle,
      },
    });

    console.log('[Pipeline] Complete!');
    return {
      success: true,
      qaScore: qa.overallScore,
      qaPassed: qa.passed,
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Pipeline] Error:', errorMessage);

    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'FAILED' },
    });

    await prisma.adProject.update({
      where: { id: projectId },
      data: { status: 'FAILED' },
    });

    return { success: false, error: errorMessage };
  }
}

/**
 * Run QA in demo mode (synchronously with mocked results)
 */
async function runDemoQA(projectId: string, iterationNum: number, script: string) {
  // Create or find the iteration
  let iteration = await prisma.adIteration.findFirst({
    where: { projectId, iterationNum },
  });

  if (!iteration) {
    iteration = await prisma.adIteration.create({
      data: {
        projectId,
        iterationNum,
        status: 'QA_RUNNING',
      },
    });
  } else {
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'QA_RUNNING' },
    });
  }

  // Generate mock QA scores (in a real implementation, this would call an AI service)
  const mockScores = {
    overallScore: Math.floor(Math.random() * 20) + 75, // 75-95
    trustScore: Math.floor(Math.random() * 20) + 75,
    naturalnessScore: Math.floor(Math.random() * 20) + 70,
    hookStrength: Math.floor(Math.random() * 25) + 70,
    believability: Math.floor(Math.random() * 20) + 75,
    conversionIntent: Math.floor(Math.random() * 20) + 70,
  };

  const passed = mockScores.overallScore >= 80;

  // Create QA result
  const qaResult = await prisma.qAResult.create({
    data: {
      iterationId: iteration.id,
      ...mockScores,
      feelsLikePodcastAd: true,
      wouldHostSayThis: mockScores.naturalnessScore > 75,
      tooSalesy: mockScores.trustScore < 70,
      beliefEstablished: mockScores.believability > 75,
      hookStrongFirst3Sec: mockScores.hookStrength > 75,
      transformationClear: true,
      passed,
      specificFailures: passed ? '[]' : JSON.stringify(['Script could be more conversational']),
      whatFeelsWrong: passed ? null : 'The script feels slightly promotional',
      rewriteGuidance: passed ? null : 'Try making the tone more casual and authentic',
    },
  });

  // Update iteration status
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: {
      status: passed ? 'QA_PASSED' : 'QA_FAILED',
      qaScore: mockScores.overallScore,
      qaFeedback: JSON.stringify({
        scores: mockScores,
        passed,
        feedback: passed ? 'Great script!' : 'Needs some refinement',
      }),
    },
  });

  // Update project status
  await prisma.adProject.update({
    where: { id: projectId },
    data: { status: passed ? 'FINAL' : 'DRAFT' },
  });

  return qaResult;
}

/**
 * POST /api/projects/[id]/generate
 * Start the generation pipeline for a project
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const project = await prisma.adProject.findUnique({
      where: { id: params.id },
      include: {
        iterations: {
          orderBy: { iterationNum: 'desc' },
          take: 1,
          include: {
            scriptVersions: {
              orderBy: { versionNum: 'desc' },
              take: 1,
            },
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }

    // Check if already generating
    if (project.status === 'GENERATING' || project.status === 'REFINING') {
      return NextResponse.json(
        { error: 'Generation already in progress' },
        { status: 400 }
      );
    }

    // Update project status
    await prisma.adProject.update({
      where: { id: params.id },
      data: { status: 'GENERATING' },
    });

    // Check if this is a custom script project (has finalScript or existing script version)
    const hasCustomScript = project.finalScript || project.iterations[0]?.scriptVersions[0]?.source === 'USER';
    const script = project.finalScript || project.iterations[0]?.scriptVersions[0]?.content || '';
    const iterationNum = project.iterations[0]?.iterationNum || 1;

    // Check if we're in demo mode or queue is unavailable
    const queueAvailable = await isQueueAvailable();
    const isDemoMode = process.env.DEMO_MODE === 'true';

    if (hasCustomScript) {
      if (isDemoMode) {
        // Demo mode - run QA synchronously with mocked results
        const qaResult = await runDemoQA(params.id, iterationNum, script);

        return NextResponse.json({
          success: true,
          message: 'QA completed (demo mode)',
          mode: 'demo',
          qaScore: qaResult.overallScore,
          qaPassed: qaResult.passed,
        });
      }

      if (queueAvailable) {
        // Queue QA for real processing
        const job = await queueQA(
          params.id,
          iterationNum,
          {
            projectId: params.id,
            iterationNum,
            script: {
              naturalScript: script,
              cadenceMarkers: [],
              emphasisNotes: [],
            },
          }
        );

        return NextResponse.json({
          success: true,
          message: 'QA started for custom script',
          jobId: job.id,
          mode: 'custom',
        });
      }

      // Run QA synchronously (no queue available)
      console.log('[Generate] Running QA synchronously for custom script');
      const qaResult = await runCreativeQA({
        script,
        concept: {
          coreBeliefToInstall: project.offer,
          hookStyle: 'curiosity',
          emotionalJourneyArc: {
            opening: 'curiosity',
            tension: 'anticipation',
            resolution: 'satisfaction',
            close: 'trust',
          },
          podcastNativeAngle: 'personal recommendation',
          hookText: script.split('.')[0] || '',
          visualMetaphor: {
            concept: 'transformation',
            description: 'Visual transformation journey',
            emotionalIntent: project.desiredEmotion,
          },
          scriptStructure: {
            hook: script.split('.')[0] || '',
            problem: '',
            agitate: '',
            solution: project.product,
            proof: '',
            cta: project.offer,
            close: '',
          },
        },
        style: project.style as AdStyle,
      });

      if (qaResult.success && qaResult.data) {
        // Save QA result
        const iteration = await prisma.adIteration.findFirst({
          where: { projectId: params.id, iterationNum },
        });
        if (iteration) {
          await prisma.qAResult.create({
            data: {
              iterationId: iteration.id,
              overallScore: qaResult.data.overallScore,
              trustScore: qaResult.data.scores.trust,
              naturalnessScore: qaResult.data.scores.naturalness,
              hookStrength: qaResult.data.scores.hookStrength,
              believability: qaResult.data.scores.believability,
              conversionIntent: qaResult.data.scores.conversionIntent,
              feelsLikePodcastAd: qaResult.data.checks.feelsLikePodcastAd,
              wouldHostSayThis: qaResult.data.checks.wouldHostSayThis,
              tooSalesy: qaResult.data.checks.tooSalesy,
              beliefEstablished: qaResult.data.checks.beliefEstablished,
              hookStrongFirst3Sec: qaResult.data.checks.hookStrongFirst3Sec,
              transformationClear: qaResult.data.checks.transformationClear,
              specificFailures: JSON.stringify(qaResult.data.specificFailures),
              whatFeelsWrong: qaResult.data.whatFeelsWrong,
              rewriteGuidance: qaResult.data.rewriteGuidance,
              passed: qaResult.data.passed,
            },
          });

          await prisma.adIteration.update({
            where: { id: iteration.id },
            data: {
              status: qaResult.data.passed ? 'QA_PASSED' : 'QA_FAILED',
              qaScore: qaResult.data.overallScore,
              qaFeedback: JSON.stringify(qaResult.data),
            },
          });

          await prisma.adProject.update({
            where: { id: params.id },
            data: {
              status: qaResult.data.passed ? 'FINAL' : 'DRAFT',
              finalScript: script,
            },
          });
        }

        return NextResponse.json({
          success: true,
          message: 'QA completed',
          mode: 'sync',
          qaScore: qaResult.data.overallScore,
          qaPassed: qaResult.data.passed,
        });
      }

      return NextResponse.json({
        success: false,
        error: qaResult.error || 'QA failed',
      }, { status: 500 });
    }

    // Normal generation mode
    if (isDemoMode) {
      // In demo mode without a custom script, create a mock script first
      const mockScript = `Hey, so I've been using ${project.product} from ${project.brand} for a few weeks now, and I gotta tell you - it's been a game changer. You know how ${project.offer}? Well, this actually delivers on that promise. If you're like me and you've tried a bunch of stuff that didn't work, give this a shot.`;

      // Save the mock script
      let iteration = await prisma.adIteration.findFirst({
        where: { projectId: params.id, iterationNum: 1 },
      });

      if (!iteration) {
        iteration = await prisma.adIteration.create({
          data: {
            projectId: params.id,
            iterationNum: 1,
            status: 'SCRIPT_DRAFT',
          },
        });
      }

      await prisma.scriptVersion.create({
        data: {
          iterationId: iteration.id,
          versionNum: 1,
          stage: 'DRAFT',
          content: mockScript,
          source: 'DEMO',
        },
      });

      // Run QA on the mock script
      const qaResult = await runDemoQA(params.id, 1, mockScript);

      return NextResponse.json({
        success: true,
        message: 'Generation completed (demo mode)',
        mode: 'demo',
        qaScore: qaResult.overallScore,
        qaPassed: qaResult.passed,
      });
    }

    // Check if queue is available for background processing
    if (queueAvailable) {
      // Start from Creative Director with real queue
      const job = await queueGeneration(
        params.id,
        1,
        'CREATIVE_DIRECTOR',
        { projectId: params.id, iterationNum: 1 }
      );

      return NextResponse.json({
        success: true,
        message: 'Generation started',
        jobId: job.id,
        mode: 'generate',
      });
    }

    // Run full pipeline synchronously (no Redis available)
    console.log('[Generate] Running full pipeline synchronously (no Redis)');

    // Run the pipeline in the background and return immediately
    // This is a fire-and-forget pattern for long-running tasks
    runFullPipeline(params.id).then((result) => {
      console.log('[Generate] Pipeline result:', result);
    }).catch((error) => {
      console.error('[Generate] Pipeline error:', error);
    });

    return NextResponse.json({
      success: true,
      message: 'Generation started (synchronous mode)',
      mode: 'sync',
    });
  } catch (error) {
    console.error('Failed to start generation:', error);

    // Reset project status on error
    try {
      await prisma.adProject.update({
        where: { id: params.id },
        data: { status: 'DRAFT' },
      });
    } catch {}

    return NextResponse.json(
      { error: 'Failed to start generation' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/projects/[id]/generate
 * Get the current generation status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const project = await prisma.adProject.findUnique({
      where: { id: params.id },
      include: {
        iterations: {
          orderBy: { iterationNum: 'desc' },
          take: 1,
          include: {
            qaResults: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }

    const latestIteration = project.iterations[0];
    const latestQA = latestIteration?.qaResults[0];

    return NextResponse.json({
      projectId: project.id,
      status: project.status,
      currentIteration: latestIteration?.iterationNum || 0,
      currentStage: latestIteration?.status || 'NOT_STARTED',
      qaScore: latestQA?.overallScore,
      qaPassed: latestQA?.passed,
      demoMode: process.env.DEMO_MODE === 'true',
    });
  } catch (error) {
    console.error('Failed to get generation status:', error);
    return NextResponse.json(
      { error: 'Failed to get generation status' },
      { status: 500 }
    );
  }
}

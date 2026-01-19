/**
 * Generation Worker
 *
 * Processes the main AI generation pipeline stages.
 */

import { Job } from 'bullmq';
import { prisma } from '@/lib/db';
import {
  runCreativeDirector,
  runHUMAID,
  runGeminiImage,
  runVisionAnalysis,
  runVeo,
} from '@/lib/ai';
import { queueQA, queueGeneration } from '@/lib/queue';
import type { GenerationJobData, JobResult, PipelineStage } from '@/types';

/**
 * Process a generation job through the appropriate stage
 */
export async function processGenerationJob(
  job: Job<GenerationJobData>
): Promise<JobResult> {
  const { projectId, iterationNum, stage, context } = job.data;

  try {
    // Update job progress
    await job.updateProgress(10);

    // Get the project
    const project = await prisma.adProject.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    // Get or create iteration
    let iteration = await prisma.adIteration.findUnique({
      where: {
        projectId_iterationNum: { projectId, iterationNum },
      },
    });

    if (!iteration) {
      iteration = await prisma.adIteration.create({
        data: {
          projectId,
          iterationNum,
          status: 'PENDING',
        },
      });
    }

    await job.updateProgress(20);

    // Process based on stage
    let result: JobResult;

    switch (stage) {
      case 'CREATIVE_DIRECTOR':
        result = await processCreativeDirector(job, project, iteration, context);
        break;

      case 'HUMAID_SCRIPT':
        result = await processHUMAID(job, project, iteration, context);
        break;

      case 'GEMINI_IMAGE':
        result = await processGeminiImage(job, project, iteration, context);
        break;

      case 'VISION_ANALYSIS':
        result = await processVisionAnalysis(job, project, iteration, context);
        break;

      case 'VEO_VIDEO':
        result = await processVeoVideo(job, project, iteration, context);
        break;

      default:
        throw new Error(`Unknown stage: ${stage}`);
    }

    // Log the prompt chain
    await logPromptChain(projectId, stage, result);

    await job.updateProgress(100);

    // Queue next stage if applicable
    if (result.success && result.nextStage) {
      await queueGeneration(
        projectId,
        iterationNum,
        result.nextStage,
        result.context
      );
    }

    return result;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Update iteration status
    await prisma.adIteration.update({
      where: { id: job.data.projectId },
      data: { status: 'PENDING' },
    }).catch(() => {}); // Ignore if iteration doesn't exist yet

    return {
      success: false,
      stage,
      context,
      error: errorMessage,
    };
  }
}

/**
 * Process Creative Director stage
 */
async function processCreativeDirector(
  job: Job<GenerationJobData>,
  project: any,
  iteration: any,
  context: GenerationJobData['context']
): Promise<JobResult> {
  const response = await runCreativeDirector({
    brand: project.brand,
    product: project.product,
    offer: project.offer,
    icp: project.icp,
    pricePoint: project.pricePoint || undefined,
    primaryObjection: project.primaryObjection || undefined,
    desiredEmotion: project.desiredEmotion,
    adLength: project.adLength,
    style: project.style,
  });

  await job.updateProgress(50);

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Creative Director failed');
  }

  // Update iteration with concept
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: {
      concept: response.data as any,
      status: 'CONCEPT_GENERATED',
    },
  });

  await job.updateProgress(80);

  return {
    success: true,
    stage: 'CREATIVE_DIRECTOR',
    nextStage: 'HUMAID_SCRIPT',
    context: {
      ...context,
      concept: response.data,
    },
  };
}

/**
 * Process HUMAID script naturalization
 */
async function processHUMAID(
  job: Job<GenerationJobData>,
  project: any,
  iteration: any,
  context: GenerationJobData['context']
): Promise<JobResult> {
  if (!context.concept) {
    throw new Error('Missing concept for HUMAID stage');
  }

  const response = await runHUMAID({
    scriptOutline: context.concept.scriptStructure,
    emotionalIntent: context.concept.emotionalJourneyArc.close,
    adLength: project.adLength,
    style: project.style,
    hookText: context.concept.hookText,
  });

  await job.updateProgress(50);

  if (!response.success || !response.data) {
    throw new Error(response.error || 'HUMAID failed');
  }

  // Save script version
  const existingVersions = await prisma.scriptVersion.count({
    where: { iterationId: iteration.id },
  });

  await prisma.scriptVersion.create({
    data: {
      iterationId: iteration.id,
      versionNum: existingVersions + 1,
      stage: 'HUMANIZED',
      content: response.data.naturalScript,
      cadenceMarkers: response.data.cadenceMarkers as any,
      emphasisNotes: response.data.emphasisNotes as any,
      source: 'HUMAID',
      promptUsed: response.promptUsed,
    },
  });

  // Update iteration status
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: { status: 'SCRIPT_HUMANIZED' },
  });

  await job.updateProgress(80);

  return {
    success: true,
    stage: 'HUMAID_SCRIPT',
    nextStage: 'GEMINI_IMAGE',
    context: {
      ...context,
      script: response.data,
    },
  };
}

/**
 * Process Gemini image generation
 */
async function processGeminiImage(
  job: Job<GenerationJobData>,
  project: any,
  iteration: any,
  context: GenerationJobData['context']
): Promise<JobResult> {
  if (!context.concept) {
    throw new Error('Missing concept for image generation');
  }

  const response = await runGeminiImage({
    visualMetaphor: context.concept.visualMetaphor,
    brand: project.brand,
    desiredEmotion: project.desiredEmotion,
  });

  await job.updateProgress(50);

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Gemini image generation failed');
  }

  // Save image version
  const existingVersions = await prisma.imageVersion.count({
    where: { iterationId: iteration.id },
  });

  await prisma.imageVersion.create({
    data: {
      iterationId: iteration.id,
      versionNum: existingVersions + 1,
      imageUrl: response.data.imageUrl,
      promptUsed: response.data.promptUsed,
      metaphorType: response.data.metaphorType,
      conceptExplanation: response.data.conceptExplanation,
    },
  });

  // Update iteration status
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: { status: 'IMAGE_GENERATED' },
  });

  await job.updateProgress(80);

  return {
    success: true,
    stage: 'GEMINI_IMAGE',
    nextStage: 'VISION_ANALYSIS',
    context: {
      ...context,
      image: response.data,
    },
  };
}

/**
 * Process Vision analysis for prompt extraction
 */
async function processVisionAnalysis(
  job: Job<GenerationJobData>,
  project: any,
  iteration: any,
  context: GenerationJobData['context']
): Promise<JobResult> {
  if (!context.concept || !context.image) {
    throw new Error('Missing concept or image for vision analysis');
  }

  const response = await runVisionAnalysis({
    imageUrl: context.image.imageUrl,
    originalConcept: context.concept,
  });

  await job.updateProgress(50);

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Vision analysis failed');
  }

  // Update the latest image version with extracted data
  const latestImage = await prisma.imageVersion.findFirst({
    where: { iterationId: iteration.id },
    orderBy: { versionNum: 'desc' },
  });

  if (latestImage) {
    await prisma.imageVersion.update({
      where: { id: latestImage.id },
      data: {
        extractedNarrative: response.data.storyNarrative,
        extractedEmotion: response.data.emotionalTakeaway,
        extractedTransformation: response.data.impliedTransformation,
        psychologicalAnalysis: response.data.psychologicalAnalysis,
        refinedCreativePrompt: response.data.refinedCreativePrompt,
      },
    });
  }

  // Update iteration status
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: { status: 'PROMPT_EXTRACTED' },
  });

  await job.updateProgress(80);

  return {
    success: true,
    stage: 'VISION_ANALYSIS',
    nextStage: 'VEO_VIDEO',
    context: {
      ...context,
      visionAnalysis: response.data,
    },
  };
}

/**
 * Process Veo video generation
 */
async function processVeoVideo(
  job: Job<GenerationJobData>,
  project: any,
  iteration: any,
  context: GenerationJobData['context']
): Promise<JobResult> {
  if (!context.visionAnalysis || !context.concept) {
    throw new Error('Missing vision analysis or concept for video generation');
  }

  // Update status to generating
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: { status: 'VIDEO_GENERATING' },
  });

  const response = await runVeo({
    refinedPrompt: context.visionAnalysis.refinedCreativePrompt,
    narrativeBeats: [
      context.concept.scriptStructure.hook,
      context.concept.scriptStructure.problem,
      context.concept.scriptStructure.solution,
      context.concept.scriptStructure.cta,
    ],
    visualPacing: 'medium',
    emotionalArc: context.concept.emotionalJourneyArc.close,
    ctaMoment: context.concept.scriptStructure.cta,
    adLength: project.adLength,
  });

  await job.updateProgress(50);

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Veo video generation failed');
  }

  // Save video version
  const existingVersions = await prisma.videoVersion.count({
    where: { iterationId: iteration.id },
  });

  await prisma.videoVersion.create({
    data: {
      iterationId: iteration.id,
      versionNum: existingVersions + 1,
      videoUrl: response.data.videoUrl,
      thumbnailUrl: response.data.thumbnailUrl,
      promptUsed: context.visionAnalysis.refinedCreativePrompt,
      status: response.data.status === 'completed' ? 'COMPLETED' : 'GENERATING',
      errorMessage: response.data.errorMessage,
    },
  });

  // Update iteration status
  await prisma.adIteration.update({
    where: { id: iteration.id },
    data: { status: 'VIDEO_GENERATED' },
  });

  await job.updateProgress(80);

  // Queue QA
  await queueQA(project.id, iteration.iterationNum, {
    ...context,
    video: response.data,
  });

  return {
    success: true,
    stage: 'VEO_VIDEO',
    nextStage: 'CREATIVE_QA',
    context: {
      ...context,
      video: response.data,
    },
  };
}

/**
 * Log prompt chain for replay
 */
async function logPromptChain(
  projectId: string,
  stage: PipelineStage,
  result: JobResult
): Promise<void> {
  const existingChains = await prisma.promptChain.count({
    where: { projectId },
  });

  await prisma.promptChain.create({
    data: {
      projectId,
      chainOrder: existingChains + 1,
      stage,
      provider: getProviderForStage(stage),
      promptInput: JSON.stringify(result.context),
      promptOutput: result.success ? JSON.stringify(result.context) : result.error,
      success: result.success,
      errorMessage: result.error,
    },
  });
}

function getProviderForStage(stage: PipelineStage): string {
  const providers: Record<PipelineStage, string> = {
    CREATIVE_DIRECTOR: 'GPT-4',
    HUMAID_SCRIPT: 'HUMAID',
    GEMINI_IMAGE: 'Gemini',
    VISION_ANALYSIS: 'GPT-4-Vision',
    VEO_VIDEO: 'Veo',
    CREATIVE_QA: 'GPT-4',
    FEEDBACK_REWRITE: 'GPT-4',
  };

  return providers[stage];
}

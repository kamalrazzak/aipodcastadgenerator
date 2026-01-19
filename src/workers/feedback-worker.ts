/**
 * Feedback Worker
 *
 * Processes feedback loop jobs - takes QA feedback and rewrites the concept.
 */

import { Job } from 'bullmq';
import { prisma } from '@/lib/db';
import { runFeedbackRewrite } from '@/lib/ai';
import { queueGeneration } from '@/lib/queue';
import type { GenerationJobData, JobResult } from '@/types';

/**
 * Process a feedback loop job
 */
export async function processFeedbackJob(
  job: Job<GenerationJobData>
): Promise<JobResult> {
  const { projectId, iterationNum, context } = job.data;

  try {
    await job.updateProgress(10);

    // Validate we have the required context
    if (!context.concept || !context.qa) {
      throw new Error('Missing concept or QA feedback for rewrite');
    }

    // Get project
    const project = await prisma.adProject.findUnique({
      where: { id: projectId },
    });

    if (!project) {
      throw new Error(`Project ${projectId} not found`);
    }

    // Update project status
    await prisma.adProject.update({
      where: { id: projectId },
      data: { status: 'REFINING' },
    });

    await job.updateProgress(20);

    // Run feedback rewrite
    const rewriteResponse = await runFeedbackRewrite(
      context.concept,
      context.qa,
      iterationNum
    );

    await job.updateProgress(60);

    if (!rewriteResponse.success || !rewriteResponse.data) {
      throw new Error(rewriteResponse.error || 'Feedback rewrite failed');
    }

    const revisedConcept = rewriteResponse.data;

    // Create new iteration
    const newIteration = await prisma.adIteration.create({
      data: {
        projectId,
        iterationNum,
        concept: revisedConcept as any,
        status: 'CONCEPT_GENERATED',
      },
    });

    // Log the prompt chain
    await prisma.promptChain.create({
      data: {
        projectId,
        chainOrder: await prisma.promptChain.count({ where: { projectId } }) + 1,
        stage: 'FEEDBACK_REWRITE',
        provider: 'GPT-4',
        promptInput: JSON.stringify({
          originalConcept: context.concept,
          qaFeedback: context.qa,
        }),
        promptOutput: JSON.stringify(revisedConcept),
        success: true,
      },
    });

    await job.updateProgress(80);

    // Queue the next pipeline stage (start from HUMAID with revised concept)
    const newContext = {
      projectId,
      iterationNum,
      concept: revisedConcept,
    };

    await queueGeneration(projectId, iterationNum, 'HUMAID_SCRIPT', newContext);

    await job.updateProgress(100);

    console.log(`🔄 Iteration ${iterationNum} started for project ${projectId}`);

    return {
      success: true,
      stage: 'FEEDBACK_REWRITE',
      nextStage: 'HUMAID_SCRIPT',
      context: newContext,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    // Mark project as failed if rewrite fails
    await prisma.adProject.update({
      where: { id: projectId },
      data: { status: 'FAILED' },
    }).catch(() => {});

    return {
      success: false,
      stage: 'FEEDBACK_REWRITE',
      context,
      error: errorMessage,
    };
  }
}

/**
 * Get iteration history for a project
 */
export async function getIterationHistory(projectId: string): Promise<{
  iterations: {
    num: number;
    score: number | null;
    passed: boolean;
    improvements: string[];
  }[];
  totalIterations: number;
  finalScore: number | null;
}> {
  const iterations = await prisma.adIteration.findMany({
    where: { projectId },
    orderBy: { iterationNum: 'asc' },
    include: {
      qaResults: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  });

  return {
    iterations: iterations.map((iter) => {
      const qa = iter.qaResults[0];
      return {
        num: iter.iterationNum,
        score: iter.qaScore,
        passed: qa?.passed ?? false,
        improvements: qa?.specificFailures as string[] ?? [],
      };
    }),
    totalIterations: iterations.length,
    finalScore: iterations[iterations.length - 1]?.qaScore ?? null,
  };
}

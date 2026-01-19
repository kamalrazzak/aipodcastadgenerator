/**
 * QA Worker
 *
 * Processes Creative QA evaluation jobs.
 */

import { Job } from 'bullmq';
import { prisma } from '@/lib/db';
import { runCreativeQA } from '@/lib/ai';
import { queueFeedbackLoop } from '@/lib/queue';
import type { GenerationJobData, JobResult } from '@/types';

const QA_THRESHOLD = parseInt(process.env.QA_THRESHOLD || '85', 10);
const MAX_ITERATIONS = parseInt(process.env.MAX_ITERATIONS || '5', 10);

/**
 * Process a QA job
 */
export async function processQAJob(
  job: Job<GenerationJobData>
): Promise<JobResult> {
  const { projectId, iterationNum, context } = job.data;

  try {
    await job.updateProgress(10);

    // Get project and iteration
    const [project, iteration] = await Promise.all([
      prisma.adProject.findUnique({ where: { id: projectId } }),
      prisma.adIteration.findUnique({
        where: {
          projectId_iterationNum: { projectId, iterationNum },
        },
        include: {
          scriptVersions: {
            orderBy: { versionNum: 'desc' },
            take: 1,
          },
        },
      }),
    ]);

    if (!project || !iteration) {
      throw new Error('Project or iteration not found');
    }

    // Update status
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: { status: 'QA_RUNNING' },
    });

    await job.updateProgress(20);

    // Get the latest script
    const latestScript = iteration.scriptVersions[0];
    if (!latestScript || !context.concept) {
      throw new Error('Missing script or concept for QA');
    }

    // Run QA
    const qaResponse = await runCreativeQA({
      script: latestScript.content,
      concept: context.concept,
      videoUrl: context.video?.videoUrl,
      style: project.style,
    });

    await job.updateProgress(60);

    if (!qaResponse.success || !qaResponse.data) {
      throw new Error(qaResponse.error || 'QA evaluation failed');
    }

    const qaResult = qaResponse.data;

    // Save QA result
    await prisma.qAResult.create({
      data: {
        iterationId: iteration.id,
        overallScore: qaResult.overallScore,
        trustScore: qaResult.scores.trust,
        naturalnessScore: qaResult.scores.naturalness,
        hookStrength: qaResult.scores.hookStrength,
        believability: qaResult.scores.believability,
        conversionIntent: qaResult.scores.conversionIntent,
        feelsLikePodcastAd: qaResult.checks.feelsLikePodcastAd,
        wouldHostSayThis: qaResult.checks.wouldHostSayThis,
        tooSalesy: qaResult.checks.tooSalesy,
        beliefEstablished: qaResult.checks.beliefEstablished,
        hookStrongFirst3Sec: qaResult.checks.hookStrongFirst3Sec,
        transformationClear: qaResult.checks.transformationClear,
        specificFailures: qaResult.specificFailures as any,
        whatFeelsWrong: qaResult.whatFeelsWrong,
        rewriteGuidance: qaResult.rewriteGuidance,
        passed: qaResult.passed,
      },
    });

    // Update iteration with QA score
    await prisma.adIteration.update({
      where: { id: iteration.id },
      data: {
        qaScore: qaResult.overallScore,
        qaFeedback: qaResult as any,
        status: qaResult.passed ? 'QA_PASSED' : 'QA_FAILED',
      },
    });

    await job.updateProgress(80);

    // Check if passed or max iterations reached
    if (qaResult.passed) {
      // QA passed - finalize the project
      await finalizeProject(projectId, iteration.id, latestScript.content);

      return {
        success: true,
        stage: 'CREATIVE_QA',
        context: {
          ...context,
          qa: qaResult,
        },
      };
    }

    // Check max iterations
    if (iterationNum >= MAX_ITERATIONS) {
      console.log(`Max iterations (${MAX_ITERATIONS}) reached for project ${projectId}`);

      // Still finalize but mark as best effort
      await finalizeProject(projectId, iteration.id, latestScript.content, true);

      return {
        success: true,
        stage: 'CREATIVE_QA',
        context: {
          ...context,
          qa: qaResult,
        },
      };
    }

    // QA failed - queue feedback loop
    await queueFeedbackLoop(projectId, iterationNum + 1, {
      ...context,
      qa: qaResult,
    });

    await job.updateProgress(100);

    return {
      success: true,
      stage: 'CREATIVE_QA',
      nextStage: 'FEEDBACK_REWRITE',
      context: {
        ...context,
        qa: qaResult,
      },
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    return {
      success: false,
      stage: 'CREATIVE_QA',
      context,
      error: errorMessage,
    };
  }
}

/**
 * Finalize the project with the best script
 */
async function finalizeProject(
  projectId: string,
  iterationId: string,
  script: string,
  maxIterationsReached: boolean = false
): Promise<void> {
  // Generate creative rationale
  const rationale = maxIterationsReached
    ? 'This script represents the best effort after maximum iterations. Further manual refinement may improve results.'
    : 'This script passed all quality checks and is ready for production use.';

  // Update project status
  await prisma.adProject.update({
    where: { id: projectId },
    data: {
      status: 'FINAL',
      finalScript: script,
      creativeRationale: rationale,
    },
  });

  // Update iteration status
  await prisma.adIteration.update({
    where: { id: iterationId },
    data: { status: 'COMPLETED' },
  });

  console.log(`✨ Project ${projectId} finalized!`);
}

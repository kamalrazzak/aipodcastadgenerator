import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

/**
 * GET /api/projects/[id]/timeline
 * Get the full iteration timeline for a project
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
          orderBy: { iterationNum: 'asc' },
          include: {
            scriptVersions: {
              orderBy: { versionNum: 'desc' },
              take: 1,
              select: {
                content: true,
                stage: true,
              },
            },
            imageVersions: {
              orderBy: { versionNum: 'desc' },
              take: 1,
              select: {
                imageUrl: true,
                metaphorType: true,
              },
            },
            videoVersions: {
              orderBy: { versionNum: 'desc' },
              take: 1,
              select: {
                videoUrl: true,
                thumbnailUrl: true,
                status: true,
              },
            },
            qaResults: {
              orderBy: { createdAt: 'desc' },
              take: 1,
            },
          },
        },
        promptChains: {
          orderBy: { chainOrder: 'asc' },
          select: {
            stage: true,
            provider: true,
            success: true,
            latencyMs: true,
            createdAt: true,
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

    // Transform into timeline format
    const timeline = project.iterations.map((iteration) => {
      const qa = iteration.qaResults[0];
      const script = iteration.scriptVersions[0];
      const image = iteration.imageVersions[0];
      const video = iteration.videoVersions[0];

      return {
        iterationNum: iteration.iterationNum,
        status: iteration.status,
        createdAt: iteration.createdAt,
        concept: iteration.concept,
        script: script
          ? {
              content: script.content,
              stage: script.stage,
            }
          : null,
        image: image
          ? {
              url: image.imageUrl,
              metaphorType: image.metaphorType,
            }
          : null,
        video: video
          ? {
              url: video.videoUrl,
              thumbnailUrl: video.thumbnailUrl,
              status: video.status,
            }
          : null,
        qa: qa
          ? {
              overallScore: qa.overallScore,
              scores: {
                trust: qa.trustScore,
                naturalness: qa.naturalnessScore,
                hookStrength: qa.hookStrength,
                believability: qa.believability,
                conversionIntent: qa.conversionIntent,
              },
              passed: qa.passed,
              specificFailures: qa.specificFailures,
              rewriteGuidance: qa.rewriteGuidance,
            }
          : null,
      };
    });

    // Calculate overall progress
    const totalIterations = timeline.length;
    const latestIteration = timeline[timeline.length - 1];
    const isComplete = project.status === 'FINAL';
    const finalScore = latestIteration?.qa?.overallScore || null;

    return NextResponse.json({
      projectId: project.id,
      projectStatus: project.status,
      timeline,
      summary: {
        totalIterations,
        finalScore,
        isComplete,
        startedAt: project.createdAt,
        completedAt: isComplete ? project.updatedAt : null,
      },
      promptChainSummary: project.promptChains.map((chain) => ({
        stage: chain.stage,
        provider: chain.provider,
        success: chain.success,
        latencyMs: chain.latencyMs,
        timestamp: chain.createdAt,
      })),
    });
  } catch (error) {
    console.error('Failed to get timeline:', error);
    return NextResponse.json(
      { error: 'Failed to get timeline' },
      { status: 500 }
    );
  }
}

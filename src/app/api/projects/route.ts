import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { z } from 'zod';

// Validation schema for creating a project
const createProjectSchema = z.object({
  brand: z.string().min(1, 'Brand is required'),
  product: z.string().min(1, 'Product is required'),
  offer: z.string().optional().default('Custom script provided'),
  icp: z.string().optional().default('Not specified'),
  pricePoint: z.string().optional(),
  primaryObjection: z.string().optional(),
  desiredEmotion: z.enum(['TRUST', 'URGENCY', 'CURIOSITY', 'RELIEF', 'EXCITEMENT']),
  adLength: z.enum(['THIRTY_SEC', 'FORTY_FIVE_SEC', 'SIXTY_SEC']),
  style: z.enum(['HOST_READ', 'PRODUCED']),
  scriptMode: z.enum(['generate', 'custom']).optional().default('generate'),
  customScript: z.string().optional(),
});

/**
 * GET /api/projects
 * List all projects
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    const where = status ? { status: status as any } : {};

    const [projects, total] = await Promise.all([
      prisma.adProject.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
        include: {
          iterations: {
            orderBy: { iterationNum: 'desc' },
            take: 1,
            select: {
              iterationNum: true,
              status: true,
              qaScore: true,
            },
          },
        },
      }),
      prisma.adProject.count({ where }),
    ]);

    return NextResponse.json({
      projects,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      },
    });
  } catch (error) {
    console.error('Failed to fetch projects:', error);
    return NextResponse.json(
      { error: 'Failed to fetch projects' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/projects
 * Create a new project
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validated = createProjectSchema.parse(body);

    const { scriptMode, customScript, ...projectData } = validated;

    // Create project
    const project = await prisma.adProject.create({
      data: {
        ...projectData,
        status: 'DRAFT',
        // If custom script, store it as final script initially
        finalScript: scriptMode === 'custom' ? customScript : null,
      },
    });

    // If custom script mode, create an initial iteration with the script
    if (scriptMode === 'custom' && customScript) {
      const iteration = await prisma.adIteration.create({
        data: {
          projectId: project.id,
          iterationNum: 1,
          status: 'SCRIPT_HUMANIZED',
        },
      });

      // Create script version with the custom script
      await prisma.scriptVersion.create({
        data: {
          iterationId: iteration.id,
          versionNum: 1,
          stage: 'HUMANIZED',
          content: customScript,
          source: 'USER',
          promptUsed: 'User-provided custom script',
        },
      });
    }

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation failed', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Failed to create project:', error);
    return NextResponse.json(
      { error: 'Failed to create project' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

/**
 * GET /api/projects/[id]
 * Get a single project with all details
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
            },
            imageVersions: {
              orderBy: { versionNum: 'desc' },
            },
            videoVersions: {
              orderBy: { versionNum: 'desc' },
            },
            qaResults: {
              orderBy: { createdAt: 'desc' },
            },
          },
        },
        promptChains: {
          orderBy: { chainOrder: 'asc' },
        },
      },
    });

    if (!project) {
      return NextResponse.json(
        { error: 'Project not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ project });
  } catch (error) {
    console.error('Failed to fetch project:', error);
    return NextResponse.json(
      { error: 'Failed to fetch project' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/projects/[id]
 * Update a project
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    // Only allow updating certain fields
    const allowedFields = [
      'brand',
      'product',
      'offer',
      'icp',
      'pricePoint',
      'primaryObjection',
      'desiredEmotion',
      'adLength',
      'style',
    ];

    const updates: Record<string, any> = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updates[field] = body[field];
      }
    }

    const project = await prisma.adProject.update({
      where: { id: params.id },
      data: updates,
    });

    return NextResponse.json({ project });
  } catch (error) {
    console.error('Failed to update project:', error);
    return NextResponse.json(
      { error: 'Failed to update project' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/projects/[id]
 * Delete a project
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await prisma.adProject.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete project:', error);
    return NextResponse.json(
      { error: 'Failed to delete project' },
      { status: 500 }
    );
  }
}

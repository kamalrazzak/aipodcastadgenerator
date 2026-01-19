'use client';

import Link from 'next/link';
import { Card, Badge, ScoreRing } from '@/components/ui';
import { formatDate, formatAdLength, formatStatus } from '@/lib/utils';
import { ArrowRight, Clock, Layers } from 'lucide-react';

interface ProjectCardProps {
  project: {
    id: string;
    brand: string;
    product: string;
    offer: string;
    adLength: string;
    status: string;
    createdAt: string;
    iterations?: Array<{
      iterationNum: number;
      status: string;
      qaScore: number | null;
    }>;
  };
}

export function ProjectCard({ project }: ProjectCardProps) {
  const status = formatStatus(project.status);
  const latestIteration = project.iterations?.[0];
  const hasScore = latestIteration?.qaScore !== null && latestIteration?.qaScore !== undefined;

  return (
    <Link href={`/dashboard/projects/${project.id}`}>
      <Card hover className="group">
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            {/* Brand & Product */}
            <h3 className="font-semibold text-lg truncate">{project.brand}</h3>
            <p className="text-sm text-muted-foreground truncate">{project.product}</p>

            {/* Offer */}
            <p className="mt-2 text-sm text-foreground/80 line-clamp-2">{project.offer}</p>

            {/* Meta */}
            <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {formatDate(project.createdAt)}
              </div>
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                {formatAdLength(project.adLength)}
              </div>
            </div>
          </div>

          {/* Score & Status */}
          <div className="flex flex-col items-end gap-3 ml-4">
            {hasScore ? (
              <ScoreRing score={latestIteration.qaScore!} size="sm" />
            ) : (
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <span className="text-xs text-muted-foreground">--</span>
              </div>
            )}
            <Badge
              variant={
                project.status === 'FINAL'
                  ? 'green'
                  : project.status === 'GENERATING' || project.status === 'REFINING'
                  ? 'cyan'
                  : project.status === 'FAILED'
                  ? 'red'
                  : 'default'
              }
            >
              {status.label}
            </Badge>
          </div>
        </div>

        {/* Iteration count */}
        {latestIteration && (
          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              Iteration {latestIteration.iterationNum}
            </span>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-neon-cyan group-hover:translate-x-1 transition-all" />
          </div>
        )}
      </Card>
    </Link>
  );
}

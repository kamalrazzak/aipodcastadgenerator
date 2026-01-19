'use client';

import { Card, CardHeader, CardTitle, CardContent, Badge } from '@/components/ui';
import {
  Brain,
  MessageSquare,
  Image,
  Eye,
  Video,
  CheckCircle,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';

interface PipelineViewProps {
  project: any;
  latestIteration: any;
  generating: boolean;
}

const pipelineStages = [
  {
    key: 'CREATIVE_DIRECTOR',
    label: 'CD Brain',
    description: 'Creative strategy',
    icon: Brain,
    statusKey: 'CONCEPT_GENERATED',
  },
  {
    key: 'HUMAID_SCRIPT',
    label: 'HUMAID',
    description: 'Natural script',
    icon: MessageSquare,
    statusKey: 'SCRIPT_HUMANIZED',
  },
  {
    key: 'GEMINI_IMAGE',
    label: 'Gemini',
    description: 'Visual metaphor',
    icon: Image,
    statusKey: 'IMAGE_GENERATED',
  },
  {
    key: 'VISION_ANALYSIS',
    label: 'Vision',
    description: 'Prompt extraction',
    icon: Eye,
    statusKey: 'PROMPT_EXTRACTED',
  },
  {
    key: 'VEO_VIDEO',
    label: 'Veo',
    description: 'Video generation',
    icon: Video,
    statusKey: 'VIDEO_GENERATED',
  },
  {
    key: 'CREATIVE_QA',
    label: 'QA',
    description: 'Quality check',
    icon: CheckCircle,
    statusKey: 'QA_PASSED',
  },
];

const statusOrder = [
  'PENDING',
  'CONCEPT_GENERATED',
  'SCRIPT_DRAFT',
  'SCRIPT_HUMANIZED',
  'IMAGE_GENERATED',
  'PROMPT_EXTRACTED',
  'VIDEO_GENERATING',
  'VIDEO_GENERATED',
  'QA_RUNNING',
  'QA_PASSED',
  'QA_FAILED',
  'COMPLETED',
];

export function PipelineView({ project, latestIteration, generating }: PipelineViewProps) {
  const currentStatus = latestIteration?.status || 'PENDING';
  const currentStatusIndex = statusOrder.indexOf(currentStatus);

  const getStageStatus = (stage: typeof pipelineStages[0]) => {
    const stageStatusIndex = statusOrder.indexOf(stage.statusKey);

    if (currentStatusIndex >= stageStatusIndex) {
      return 'completed';
    }

    const activeStatuses = ['QA_RUNNING', 'VIDEO_GENERATING'];
    if (activeStatuses.includes(currentStatus)) {
      if (
        (currentStatus === 'VIDEO_GENERATING' && stage.key === 'VEO_VIDEO') ||
        (currentStatus === 'QA_RUNNING' && stage.key === 'CREATIVE_QA')
      ) {
        return 'active';
      }
    }

    // Check if this is the next stage after completed ones
    const prevStage = pipelineStages[pipelineStages.indexOf(stage) - 1];
    if (prevStage) {
      const prevStageIndex = statusOrder.indexOf(prevStage.statusKey);
      if (currentStatusIndex === prevStageIndex) {
        return 'active';
      }
    }

    return 'pending';
  };

  return (
    <div className="space-y-6">
      {/* Pipeline Stages */}
      <Card>
        <CardHeader>
          <CardTitle>Generation Pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            {/* Connection Line */}
            <div className="absolute top-8 left-0 right-0 h-0.5 bg-border" />

            <div className="relative grid grid-cols-6 gap-2">
              {pipelineStages.map((stage, index) => {
                const status = getStageStatus(stage);
                const Icon = stage.icon;

                return (
                  <div key={stage.key} className="text-center">
                    <div
                      className={`
                        relative z-10 w-16 h-16 mx-auto rounded-full flex items-center justify-center
                        border-2 transition-all duration-300
                        ${
                          status === 'completed'
                            ? 'bg-neon-green/20 border-neon-green text-neon-green'
                            : status === 'active'
                            ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan animate-pulse'
                            : 'bg-card border-border text-muted-foreground'
                        }
                      `}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                    <p className="mt-2 text-sm font-medium">{stage.label}</p>
                    <p className="text-xs text-muted-foreground">{stage.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stage Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Concept */}
        {latestIteration?.concept && (
          <StageDetailCard
            title="Creative Concept"
            stage="CREATIVE_DIRECTOR"
            content={
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Core Belief:</span>
                  <p className="mt-1">{latestIteration.concept.coreBeliefToInstall}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Hook:</span>
                  <p className="mt-1 text-neon-cyan">"{latestIteration.concept.hookText}"</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Visual Metaphor:</span>
                  <p className="mt-1">{latestIteration.concept.visualMetaphor?.concept}</p>
                </div>
              </div>
            }
          />
        )}

        {/* Script */}
        {latestIteration?.scriptVersions?.[0] && (
          <StageDetailCard
            title="Script"
            stage="HUMAID_SCRIPT"
            content={
              <div className="text-sm">
                <p className="line-clamp-6 whitespace-pre-wrap">
                  {latestIteration.scriptVersions[0].content}
                </p>
                <Badge variant="cyan" className="mt-3">
                  {latestIteration.scriptVersions[0].stage}
                </Badge>
              </div>
            }
          />
        )}

        {/* Image */}
        {latestIteration?.imageVersions?.[0] && (
          <StageDetailCard
            title="Visual Metaphor"
            stage="GEMINI_IMAGE"
            content={
              <div>
                {latestIteration.imageVersions[0].imageUrl ? (
                  <img
                    src={latestIteration.imageVersions[0].imageUrl}
                    alt="Visual metaphor"
                    className="w-full aspect-video object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-full aspect-video bg-muted rounded-lg flex items-center justify-center">
                    <Image className="w-8 h-8 text-muted-foreground" />
                  </div>
                )}
                <p className="mt-2 text-xs text-muted-foreground">
                  {latestIteration.imageVersions[0].metaphorType}
                </p>
              </div>
            }
          />
        )}

        {/* Video */}
        {latestIteration?.videoVersions?.[0] && (
          <StageDetailCard
            title="Video"
            stage="VEO_VIDEO"
            content={
              <div>
                {latestIteration.videoVersions[0].thumbnailUrl ? (
                  <img
                    src={latestIteration.videoVersions[0].thumbnailUrl}
                    alt="Video thumbnail"
                    className="w-full aspect-video object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-full aspect-video bg-muted rounded-lg flex items-center justify-center">
                    <Video className="w-8 h-8 text-muted-foreground" />
                  </div>
                )}
                <Badge
                  variant={
                    latestIteration.videoVersions[0].status === 'COMPLETED'
                      ? 'green'
                      : latestIteration.videoVersions[0].status === 'FAILED'
                      ? 'red'
                      : 'orange'
                  }
                  className="mt-2"
                >
                  {latestIteration.videoVersions[0].status}
                </Badge>
              </div>
            }
          />
        )}

        {/* QA Result */}
        {latestIteration?.qaResults?.[0] && (
          <StageDetailCard
            title="QA Result"
            stage="CREATIVE_QA"
            content={
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Score:</span>
                  <span
                    className={`text-2xl font-bold ${
                      latestIteration.qaResults[0].overallScore >= 85
                        ? 'text-neon-green'
                        : latestIteration.qaResults[0].overallScore >= 70
                        ? 'text-neon-orange'
                        : 'text-red-500'
                    }`}
                  >
                    {latestIteration.qaResults[0].overallScore}
                  </span>
                </div>
                <Badge variant={latestIteration.qaResults[0].passed ? 'green' : 'red'}>
                  {latestIteration.qaResults[0].passed ? 'Passed' : 'Needs Refinement'}
                </Badge>
                {!latestIteration.qaResults[0].passed && (
                  <p className="text-muted-foreground text-xs">
                    {latestIteration.qaResults[0].rewriteGuidance}
                  </p>
                )}
              </div>
            }
          />
        )}

        {/* Feedback Loop indicator */}
        {currentStatus === 'QA_FAILED' && generating && (
          <StageDetailCard
            title="Feedback Loop"
            stage="FEEDBACK_REWRITE"
            content={
              <div className="text-center py-4">
                <RefreshCw className="w-8 h-8 mx-auto text-neon-magenta animate-spin mb-2" />
                <p className="text-sm text-muted-foreground">
                  Rewriting based on QA feedback...
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Iteration {latestIteration?.iterationNum + 1}
                </p>
              </div>
            }
          />
        )}
      </div>
    </div>
  );
}

function StageDetailCard({
  title,
  stage,
  content,
}: {
  title: string;
  stage: string;
  content: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{title}</CardTitle>
      </CardHeader>
      <CardContent>{content}</CardContent>
    </Card>
  );
}

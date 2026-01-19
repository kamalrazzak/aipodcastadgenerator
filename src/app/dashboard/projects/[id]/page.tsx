'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Header } from '@/components/dashboard';
import {
  Button,
  Badge,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
  Progress,
  ScoreRing,
} from '@/components/ui';
import { PipelineView } from '@/components/ad-builder/pipeline-view';
import { TimelineView } from '@/components/timeline/timeline-view';
import { ScorePanel } from '@/components/ad-builder/score-panel';
import { ScriptDisplay } from '@/components/ad-builder/script-display';
import { VideoPlayer } from '@/components/VideoPlayer';
import {
  Play,
  RefreshCw,
  Download,
  Copy,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Video,
  Image as ImageIcon,
} from 'lucide-react';
import { formatStatus, formatAdLength, formatAdStyle, formatEmotion } from '@/lib/utils';

interface Project {
  id: string;
  brand: string;
  product: string;
  offer: string;
  icp: string;
  pricePoint: string | null;
  primaryObjection: string | null;
  desiredEmotion: string;
  adLength: string;
  style: string;
  status: string;
  finalScript: string | null;
  creativeRationale: string | null;
  createdAt: string;
  updatedAt: string;
  iterations: any[];
  promptChains: any[];
}

export default function ProjectDetailPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<'pipeline' | 'timeline' | 'output'>('output');
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);

  const fetchProject = useCallback(async () => {
    try {
      const response = await fetch(`/api/projects/${projectId}`);
      if (!response.ok) {
        throw new Error('Project not found');
      }
      const data = await response.json();
      setProject(data.project);

      // Check if still generating
      const isGenerating =
        data.project.status === 'GENERATING' || data.project.status === 'REFINING';
      setGenerating(isGenerating);

      return isGenerating;
    } catch (error) {
      console.error('Failed to fetch project:', error);
      return false;
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  // Poll while generating
  useEffect(() => {
    if (generating && !pollingInterval) {
      const interval = setInterval(async () => {
        const stillGenerating = await fetchProject();
        if (!stillGenerating) {
          clearInterval(interval);
          setPollingInterval(null);
        }
      }, 3000);
      setPollingInterval(interval);
    }

    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [generating, pollingInterval, fetchProject]);

  const handleStartGeneration = async () => {
    setGenerating(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/generate`, {
        method: 'POST',
      });
      if (!response.ok) {
        throw new Error('Failed to start generation');
      }
      await fetchProject();
    } catch (error) {
      console.error('Failed to start generation:', error);
      setGenerating(false);
    }
  };

  const handleCopyScript = () => {
    if (project?.finalScript) {
      navigator.clipboard.writeText(project.finalScript);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-neon-cyan border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
          <h2 className="text-lg font-semibold mb-2">Project not found</h2>
          <Button onClick={() => router.push('/dashboard/projects')}>
            Back to Projects
          </Button>
        </div>
      </div>
    );
  }

  const status = formatStatus(project.status);
  const latestIteration = project.iterations?.[project.iterations.length - 1];
  const latestQA = latestIteration?.qaResults?.[0];
  const latestVideo = latestIteration?.videoVersions?.[0];
  const latestImage = latestIteration?.imageVersions?.[0];
  const hasCustomScript = project.finalScript || latestIteration?.scriptVersions?.[0]?.source === 'USER';

  return (
    <div className="min-h-screen">
      <Header
        title={project.brand}
        description={project.product}
        showNewProject={false}
      />

      <div className="p-6">
        {/* Project Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Main Info */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Project Overview</CardTitle>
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
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Offer:</span>
                    <p className="mt-1">{project.offer}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Target Audience:</span>
                    <p className="mt-1">{project.icp}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Emotion:</span>
                    <p className="mt-1">{formatEmotion(project.desiredEmotion)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Length:</span>
                    <p className="mt-1">{formatAdLength(project.adLength)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Style:</span>
                    <p className="mt-1">{formatAdStyle(project.style)}</p>
                  </div>
                  {project.pricePoint && (
                    <div>
                      <span className="text-muted-foreground">Price:</span>
                      <p className="mt-1">{project.pricePoint}</p>
                    </div>
                  )}
                </div>
              </CardContent>
              <CardFooter>
                {project.status === 'DRAFT' && (
                  <Button onClick={handleStartGeneration} loading={generating}>
                    <Play className="w-4 h-4 mr-2" />
                    {hasCustomScript ? 'Run QA Analysis' : 'Start Generation'}
                  </Button>
                )}
                {(project.status === 'GENERATING' || project.status === 'REFINING') && (
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 border-2 border-neon-cyan border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-neon-cyan">
                      {project.status === 'REFINING' ? 'Refining...' : hasCustomScript ? 'Analyzing...' : 'Generating...'}
                    </span>
                  </div>
                )}
                {project.status === 'FINAL' && (
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-neon-green" />
                    <span className="text-sm text-neon-green">Complete</span>
                  </div>
                )}
              </CardFooter>
            </Card>
          </div>

          {/* Score Panel */}
          <div>
            <ScorePanel qa={latestQA} iterationNum={latestIteration?.iterationNum} />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 mb-6 border-b border-border">
          {['pipeline', 'timeline', 'output'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'border-neon-cyan text-neon-cyan'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'pipeline' && (
          <PipelineView
            project={project}
            latestIteration={latestIteration}
            generating={generating}
          />
        )}

        {activeTab === 'timeline' && (
          <TimelineView iterations={project.iterations} />
        )}

        {activeTab === 'output' && (
          <div className="space-y-6">
            {/* Video and Image Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Generated Video */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-neon-cyan" />
                    <CardTitle>Generated Video</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  {latestVideo?.videoUrl ? (
                    <VideoPlayer
                      src={latestVideo.videoUrl}
                      poster={latestVideo.thumbnailUrl}
                      title={`${project.brand} - ${project.product} Ad`}
                    />
                  ) : latestVideo?.status === 'GENERATING' ? (
                    <div className="aspect-video bg-surface-elevated rounded-xl flex items-center justify-center">
                      <div className="text-center">
                        <div className="w-8 h-8 border-2 border-neon-cyan border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">Generating video...</p>
                      </div>
                    </div>
                  ) : (
                    <div className="aspect-video bg-surface-elevated rounded-xl flex items-center justify-center">
                      <div className="text-center text-muted-foreground">
                        <Video className="w-12 h-12 mx-auto mb-2 opacity-30" />
                        <p>Video will appear here when generation completes.</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Generated Image */}
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-neon-magenta" />
                    <CardTitle>Visual Metaphor</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  {latestImage?.imageUrl ? (
                    <div className="aspect-video rounded-xl overflow-hidden bg-surface-elevated">
                      <img
                        src={latestImage.imageUrl}
                        alt={latestImage.metaphorType || 'Visual metaphor'}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="aspect-video bg-surface-elevated rounded-xl flex items-center justify-center">
                      <div className="text-center text-muted-foreground">
                        <ImageIcon className="w-12 h-12 mx-auto mb-2 opacity-30" />
                        <p>Image will appear here when generation completes.</p>
                      </div>
                    </div>
                  )}
                  {latestImage?.conceptExplanation && (
                    <p className="mt-3 text-sm text-muted-foreground">
                      {latestImage.conceptExplanation}
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Script and Rationale Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Final Script */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Final Script</CardTitle>
                    {project.finalScript && (
                      <Button variant="ghost" size="sm" onClick={handleCopyScript}>
                        <Copy className="w-4 h-4 mr-2" />
                        Copy
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {project.finalScript ? (
                    <ScriptDisplay script={project.finalScript} />
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p>Script will appear here when generation completes.</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Creative Rationale */}
              <Card>
                <CardHeader>
                  <CardTitle>Creative Rationale</CardTitle>
                </CardHeader>
                <CardContent>
                  {project.creativeRationale ? (
                    <p className="text-sm leading-relaxed">{project.creativeRationale}</p>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      <p>Rationale will appear when generation completes.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

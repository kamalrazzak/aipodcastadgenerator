'use client';

import { Card, CardHeader, CardTitle, CardContent, Badge, ScoreRing } from '@/components/ui';
import { formatDateTime } from '@/lib/utils';
import {
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  ChevronRight,
} from 'lucide-react';
import { useState } from 'react';

interface Iteration {
  id: string;
  iterationNum: number;
  status: string;
  createdAt: string;
  concept: any;
  qaScore: number | null;
  qaResults: any[];
  scriptVersions: any[];
}

interface TimelineViewProps {
  iterations: Iteration[];
}

export function TimelineView({ iterations }: TimelineViewProps) {
  const [expandedIteration, setExpandedIteration] = useState<string | null>(
    iterations[iterations.length - 1]?.id || null
  );

  if (!iterations || iterations.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Iteration Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>No iterations yet. Start generation to see the timeline.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Iteration Timeline</CardTitle>
          <span className="text-sm text-muted-foreground">
            {iterations.length} iteration{iterations.length !== 1 ? 's' : ''}
          </span>
        </div>
      </CardHeader>
      <CardContent>
        <div className="relative">
          {/* Timeline line */}
          <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />

          {/* Iterations */}
          <div className="space-y-6">
            {iterations.map((iteration, index) => {
              const isExpanded = expandedIteration === iteration.id;
              const qa = iteration.qaResults?.[0];
              const passed = qa?.passed;
              const isLatest = index === iterations.length - 1;

              return (
                <div key={iteration.id} className="relative pl-10">
                  {/* Timeline marker */}
                  <div
                    className={`
                      absolute left-0 w-8 h-8 rounded-full flex items-center justify-center
                      border-2 z-10
                      ${
                        passed
                          ? 'bg-neon-green/20 border-neon-green text-neon-green'
                          : qa && !passed
                          ? 'bg-neon-orange/20 border-neon-orange text-neon-orange'
                          : isLatest
                          ? 'bg-neon-cyan/20 border-neon-cyan text-neon-cyan animate-pulse'
                          : 'bg-card border-border text-muted-foreground'
                      }
                    `}
                  >
                    {passed ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : qa && !passed ? (
                      <RefreshCw className="w-4 h-4" />
                    ) : (
                      <span className="text-xs font-bold">{iteration.iterationNum}</span>
                    )}
                  </div>

                  {/* Iteration content */}
                  <div
                    className={`
                      bg-muted/30 rounded-lg border border-border overflow-hidden
                      transition-all duration-200
                      ${isExpanded ? 'ring-1 ring-neon-cyan/30' : 'hover:border-white/20 cursor-pointer'}
                    `}
                    onClick={() => setExpandedIteration(isExpanded ? null : iteration.id)}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-4">
                        <div>
                          <h4 className="font-medium">Iteration {iteration.iterationNum}</h4>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(iteration.createdAt)}
                          </p>
                        </div>
                        <Badge
                          variant={
                            passed ? 'green' : qa && !passed ? 'orange' : 'cyan'
                          }
                        >
                          {passed ? 'Passed' : qa && !passed ? 'Refined' : iteration.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4">
                        {iteration.qaScore !== null && (
                          <ScoreRing score={iteration.qaScore} size="sm" />
                        )}
                        <ChevronRight
                          className={`w-4 h-4 text-muted-foreground transition-transform ${
                            isExpanded ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                    </div>

                    {/* Expanded content */}
                    {isExpanded && (
                      <div className="border-t border-border p-4 space-y-4">
                        {/* Concept Summary */}
                        {iteration.concept && (
                          <div>
                            <h5 className="text-sm font-medium mb-2">Creative Concept</h5>
                            <div className="text-sm text-muted-foreground space-y-1">
                              <p>
                                <span className="text-foreground">Hook:</span>{' '}
                                "{iteration.concept.hookText}"
                              </p>
                              <p>
                                <span className="text-foreground">Core Belief:</span>{' '}
                                {iteration.concept.coreBeliefToInstall}
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Script Preview */}
                        {iteration.scriptVersions?.[0] && (
                          <div>
                            <h5 className="text-sm font-medium mb-2">Script Preview</h5>
                            <p className="text-sm text-muted-foreground line-clamp-3">
                              {iteration.scriptVersions[0].content}
                            </p>
                          </div>
                        )}

                        {/* QA Feedback */}
                        {qa && !passed && (
                          <div>
                            <h5 className="text-sm font-medium mb-2">QA Feedback</h5>
                            <div className="bg-background/50 rounded p-3">
                              <p className="text-sm text-muted-foreground mb-2">
                                {qa.whatFeelsWrong}
                              </p>
                              {qa.specificFailures && (
                                <div className="space-y-1">
                                  {(qa.specificFailures as string[]).map((failure, i) => (
                                    <p
                                      key={i}
                                      className="text-xs text-red-400 flex items-start gap-2"
                                    >
                                      <XCircle className="w-3 h-3 mt-0.5 shrink-0" />
                                      {failure}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Score breakdown */}
                        {qa && (
                          <div>
                            <h5 className="text-sm font-medium mb-2">Score Breakdown</h5>
                            <div className="grid grid-cols-5 gap-2 text-xs">
                              <ScoreItem label="Trust" value={qa.trustScore} />
                              <ScoreItem label="Natural" value={qa.naturalnessScore} />
                              <ScoreItem label="Hook" value={qa.hookStrength} />
                              <ScoreItem label="Believe" value={qa.believability} />
                              <ScoreItem label="Convert" value={qa.conversionIntent} />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ScoreItem({ label, value }: { label: string; value: number }) {
  const color =
    value >= 85
      ? 'text-neon-green'
      : value >= 70
      ? 'text-neon-orange'
      : 'text-red-500';

  return (
    <div className="text-center">
      <p className={`font-bold ${color}`}>{value}</p>
      <p className="text-muted-foreground">{label}</p>
    </div>
  );
}

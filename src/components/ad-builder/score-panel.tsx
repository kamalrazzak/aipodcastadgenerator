'use client';

import { Card, CardHeader, CardTitle, CardContent, ScoreRing, Progress } from '@/components/ui';
import { TrendingUp, Shield, MessageSquare, Sparkles, Target } from 'lucide-react';

interface ScorePanelProps {
  qa: any;
  iterationNum?: number;
}

export function ScorePanel({ qa, iterationNum }: ScorePanelProps) {
  if (!qa) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Creative Score</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
              <span className="text-2xl text-muted-foreground">--</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Score will appear after QA evaluation
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const scores = [
    {
      label: 'Trust',
      value: qa.trustScore,
      icon: Shield,
      color: 'cyan',
    },
    {
      label: 'Naturalness',
      value: qa.naturalnessScore,
      icon: MessageSquare,
      color: 'magenta',
    },
    {
      label: 'Hook Strength',
      value: qa.hookStrength,
      icon: Sparkles,
      color: 'orange',
    },
    {
      label: 'Believability',
      value: qa.believability,
      icon: TrendingUp,
      color: 'green',
    },
    {
      label: 'Conversion',
      value: qa.conversionIntent,
      icon: Target,
      color: 'cyan',
    },
  ] as const;

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'green' as const;
    if (score >= 70) return 'orange' as const;
    return 'red' as const;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Creative Score</CardTitle>
          {iterationNum && (
            <span className="text-xs text-muted-foreground">
              Iteration {iterationNum}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Overall Score */}
        <div className="flex flex-col items-center mb-6">
          <ScoreRing score={qa.overallScore} size="lg" />
          <p className="mt-2 text-sm text-muted-foreground">Overall Score</p>
        </div>

        {/* Individual Scores */}
        <div className="space-y-4">
          {scores.map((score) => {
            const Icon = score.icon;
            return (
              <div key={score.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-muted-foreground" />
                    <span>{score.label}</span>
                  </div>
                  <span
                    className={`font-medium ${
                      score.value >= 85
                        ? 'text-neon-green'
                        : score.value >= 70
                        ? 'text-neon-orange'
                        : 'text-red-500'
                    }`}
                  >
                    {score.value}
                  </span>
                </div>
                <Progress value={score.value} color={getScoreColor(score.value)} size="sm" />
              </div>
            );
          })}
        </div>

        {/* Checks */}
        <div className="mt-6 pt-6 border-t border-border">
          <p className="text-sm font-medium mb-3">Quality Checks</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <CheckItem label="Podcast Feel" passed={qa.feelsLikePodcastAd} />
            <CheckItem label="Host Natural" passed={qa.wouldHostSayThis} />
            <CheckItem label="Not Too Salesy" passed={!qa.tooSalesy} />
            <CheckItem label="Belief Built" passed={qa.beliefEstablished} />
            <CheckItem label="Strong Hook" passed={qa.hookStrongFirst3Sec} />
            <CheckItem label="Clear Transform" passed={qa.transformationClear} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function CheckItem({ label, passed }: { label: string; passed: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-2 h-2 rounded-full ${passed ? 'bg-neon-green' : 'bg-red-500'}`}
      />
      <span className={passed ? 'text-foreground' : 'text-muted-foreground'}>
        {label}
      </span>
    </div>
  );
}

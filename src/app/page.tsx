import Link from 'next/link';
import { ArrowRight, Radio, Sparkles, Zap, RefreshCw, Target } from 'lucide-react';
import { Button } from '@/components/ui';

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-neon-cyan to-neon-magenta flex items-center justify-center">
              <Radio className="w-4 h-4 text-background" />
            </div>
            <span className="font-semibold">AI Podcast Ad Generator</span>
          </div>
          <Link href="/dashboard">
            <Button>
              Open Dashboard
              <ArrowRight className="ml-2 w-4 h-4" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-6 py-24 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-neon-cyan/10 text-neon-cyan text-sm mb-8">
            <Sparkles className="w-4 h-4" />
            AI-Powered Creative System
          </div>

          <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
            Generate{' '}
            <span className="gradient-text">High-Performing</span>
            <br />
            Podcast Ads
          </h1>

          <p className="mt-6 text-xl text-muted-foreground max-w-2xl mx-auto">
            Not just generation. Iteration. Our AI creative system thinks like a senior
            creative director - generating, evaluating, and refining until your ad is
            genuinely strong.
          </p>

          <div className="mt-10 flex items-center justify-center gap-4">
            <Link href="/dashboard/projects/new">
              <Button size="lg">
                Create Your First Ad
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="secondary" size="lg">
                View Dashboard
              </Button>
            </Link>
          </div>
        </section>

        {/* Features */}
        <section className="max-w-7xl mx-auto px-6 py-16">
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard
              icon={Zap}
              iconColor="cyan"
              title="Multi-Model Orchestration"
              description="GPT for strategy, HUMAID for naturalization, Gemini for visuals, Veo for video - all working together."
            />
            <FeatureCard
              icon={RefreshCw}
              iconColor="magenta"
              title="Iterative Refinement"
              description="Our QA agent evaluates every output. If it's not good enough, it loops back with specific feedback."
            />
            <FeatureCard
              icon={Target}
              iconColor="green"
              title="Podcast-Native Results"
              description="Scripts that sound like recommendations from a friend, not corporate messaging."
            />
          </div>
        </section>

        {/* Pipeline visualization */}
        <section className="max-w-7xl mx-auto px-6 py-16">
          <h2 className="text-3xl font-bold text-center mb-12">The Creative Pipeline</h2>

          <div className="relative">
            {/* Connection line */}
            <div className="absolute top-8 left-0 right-0 h-0.5 bg-gradient-to-r from-neon-cyan via-neon-magenta to-neon-green opacity-30 hidden md:block" />

            <div className="grid md:grid-cols-6 gap-4">
              <PipelineStep step={1} label="Intake" description="Brand, offer, ICP, emotion" />
              <PipelineStep step={2} label="CD Brain" description="Creative strategy" />
              <PipelineStep step={3} label="HUMAID" description="Natural script" />
              <PipelineStep step={4} label="Visuals" description="Image & video" />
              <PipelineStep step={5} label="QA" description="Quality check" />
              <PipelineStep step={6} label="Refine" description="Iterate until perfect" isLast />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-6 text-center text-sm text-muted-foreground">
          AI Podcast Ad Generator - Creative Lab Edition
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  iconColor,
  title,
  description,
}: {
  icon: typeof Zap;
  iconColor: 'cyan' | 'magenta' | 'green';
  title: string;
  description: string;
}) {
  const colors = {
    cyan: 'text-neon-cyan bg-neon-cyan/10',
    magenta: 'text-neon-magenta bg-neon-magenta/10',
    green: 'text-neon-green bg-neon-green/10',
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6 hover:border-white/20 transition-colors">
      <div className={`w-10 h-10 rounded-lg ${colors[iconColor]} flex items-center justify-center mb-4`}>
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function PipelineStep({
  step,
  label,
  description,
  isLast,
}: {
  step: number;
  label: string;
  description: string;
  isLast?: boolean;
}) {
  return (
    <div className="text-center relative">
      <div className="w-16 h-16 mx-auto rounded-full bg-card border border-border flex items-center justify-center text-lg font-bold relative z-10">
        {step}
      </div>
      <h4 className="mt-3 font-medium">{label}</h4>
      <p className="text-xs text-muted-foreground mt-1">{description}</p>
      {isLast && (
        <div className="mt-2">
          <RefreshCw className="w-4 h-4 mx-auto text-neon-magenta animate-spin-slow" />
        </div>
      )}
    </div>
  );
}

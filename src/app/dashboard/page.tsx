'use client';

import { useEffect, useState } from 'react';
import { Header, ProjectCard, StatsCard } from '@/components/dashboard';
import { FolderKanban, Sparkles, CheckCircle2, Clock } from 'lucide-react';

interface Project {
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
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    generating: 0,
    completed: 0,
    avgScore: 0,
  });

  useEffect(() => {
    async function fetchProjects() {
      try {
        const response = await fetch('/api/projects?limit=6');
        const data = await response.json();
        setProjects(data.projects || []);

        // Calculate stats
        const total = data.pagination?.total || 0;
        const generating = (data.projects || []).filter(
          (p: Project) => p.status === 'GENERATING' || p.status === 'REFINING'
        ).length;
        const completed = (data.projects || []).filter(
          (p: Project) => p.status === 'FINAL'
        ).length;
        const scores = (data.projects || [])
          .filter((p: Project) => p.iterations?.[0]?.qaScore)
          .map((p: Project) => p.iterations![0].qaScore!);
        const avgScore = scores.length > 0
          ? Math.round(scores.reduce((a: number, b: number) => a + b, 0) / scores.length)
          : 0;

        setStats({ total, generating, completed, avgScore });
      } catch (error) {
        console.error('Failed to fetch projects:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchProjects();
  }, []);

  return (
    <div className="min-h-screen">
      <Header title="Dashboard" description="Overview of your podcast ad projects" />

      <div className="p-6">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatsCard
            title="Total Projects"
            value={stats.total}
            icon={FolderKanban}
            iconColor="cyan"
          />
          <StatsCard
            title="In Progress"
            value={stats.generating}
            icon={Clock}
            iconColor="orange"
          />
          <StatsCard
            title="Completed"
            value={stats.completed}
            icon={CheckCircle2}
            iconColor="green"
          />
          <StatsCard
            title="Avg. QA Score"
            value={stats.avgScore || '--'}
            icon={Sparkles}
            iconColor="magenta"
          />
        </div>

        {/* Recent Projects */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent Projects</h2>
            <a
              href="/dashboard/projects"
              className="text-sm text-neon-cyan hover:underline"
            >
              View all
            </a>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-48 bg-card border border-border rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : projects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          ) : (
            <div className="bg-card border border-border rounded-xl p-12 text-center">
              <FolderKanban className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No projects yet</h3>
              <p className="text-muted-foreground mb-4">
                Create your first podcast ad to get started.
              </p>
              <a
                href="/dashboard/projects/new"
                className="inline-flex items-center px-4 py-2 bg-neon-cyan text-background font-medium rounded-lg hover:bg-neon-cyan/90"
              >
                Create Project
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

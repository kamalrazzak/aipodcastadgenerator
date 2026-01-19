'use client';

import { useEffect, useState } from 'react';
import { Header, ProjectCard } from '@/components/dashboard';
import { Badge } from '@/components/ui';
import { FolderKanban } from 'lucide-react';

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

type StatusFilter = 'all' | 'DRAFT' | 'GENERATING' | 'REFINING' | 'FINAL' | 'FAILED';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [pagination, setPagination] = useState({ total: 0, offset: 0, limit: 12 });

  useEffect(() => {
    async function fetchProjects() {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          limit: pagination.limit.toString(),
          offset: pagination.offset.toString(),
        });
        if (filter !== 'all') {
          params.set('status', filter);
        }

        const response = await fetch(`/api/projects?${params}`);
        const data = await response.json();
        setProjects(data.projects || []);
        setPagination((prev) => ({ ...prev, total: data.pagination?.total || 0 }));
      } catch (error) {
        console.error('Failed to fetch projects:', error);
      } finally {
        setLoading(false);
      }
    }

    fetchProjects();
  }, [filter, pagination.offset, pagination.limit]);

  const filters: { value: StatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'DRAFT', label: 'Draft' },
    { value: 'GENERATING', label: 'Generating' },
    { value: 'REFINING', label: 'Refining' },
    { value: 'FINAL', label: 'Complete' },
    { value: 'FAILED', label: 'Failed' },
  ];

  return (
    <div className="min-h-screen">
      <Header title="Projects" description="Manage your podcast ad projects" />

      <div className="p-6">
        {/* Filters */}
        <div className="flex items-center gap-2 mb-6">
          {filters.map((f) => (
            <button
              key={f.value}
              onClick={() => {
                setFilter(f.value);
                setPagination((prev) => ({ ...prev, offset: 0 }));
              }}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filter === f.value
                  ? 'bg-neon-cyan/10 text-neon-cyan'
                  : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Projects Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-48 bg-card border border-border rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : projects.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>

            {/* Pagination */}
            {pagination.total > pagination.limit && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <button
                  onClick={() =>
                    setPagination((prev) => ({
                      ...prev,
                      offset: Math.max(0, prev.offset - prev.limit),
                    }))
                  }
                  disabled={pagination.offset === 0}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-muted hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="text-sm text-muted-foreground">
                  {pagination.offset + 1} -{' '}
                  {Math.min(pagination.offset + pagination.limit, pagination.total)} of{' '}
                  {pagination.total}
                </span>
                <button
                  onClick={() =>
                    setPagination((prev) => ({
                      ...prev,
                      offset: prev.offset + prev.limit,
                    }))
                  }
                  disabled={pagination.offset + pagination.limit >= pagination.total}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-muted hover:bg-muted/80 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="bg-card border border-border rounded-xl p-12 text-center">
            <FolderKanban className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No projects found</h3>
            <p className="text-muted-foreground mb-4">
              {filter !== 'all'
                ? `No projects with status "${filter.toLowerCase()}".`
                : 'Create your first podcast ad to get started.'}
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
  );
}

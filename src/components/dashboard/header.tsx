'use client';

import { Bell, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui';
import Link from 'next/link';

interface HeaderProps {
  title: string;
  description?: string;
  showNewProject?: boolean;
}

export function Header({ title, description, showNewProject = true }: HeaderProps) {
  return (
    <header className="h-16 border-b border-border flex items-center justify-between px-6">
      <div>
        <h1 className="text-xl font-semibold">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground">{description}</p>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search projects..."
            className="w-64 h-9 pl-9 pr-4 bg-muted border border-border rounded-lg text-sm
                       placeholder:text-muted-foreground focus:outline-none focus:ring-2
                       focus:ring-neon-cyan/50 focus:border-neon-cyan/50"
          />
        </div>

        {/* Notifications */}
        <button className="relative p-2 rounded-lg hover:bg-white/5 transition-colors">
          <Bell className="w-5 h-5 text-muted-foreground" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-neon-cyan rounded-full" />
        </button>

        {/* New Project */}
        {showNewProject && (
          <Link href="/dashboard/projects/new">
            <Button size="sm">
              <Plus className="w-4 h-4 mr-2" />
              New Project
            </Button>
          </Link>
        )}
      </div>
    </header>
  );
}

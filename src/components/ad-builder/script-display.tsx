'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

interface ScriptDisplayProps {
  script: string;
  cadenceMarkers?: Array<{
    position: number;
    type: 'pause' | 'speed_up' | 'slow_down' | 'breath';
    duration?: string;
  }>;
  emphasisNotes?: Array<{
    word: string;
    position: number;
    type: 'stress' | 'soften' | 'elongate';
  }>;
  showMarkers?: boolean;
}

export function ScriptDisplay({
  script,
  cadenceMarkers,
  emphasisNotes,
  showMarkers = false,
}: ScriptDisplayProps) {
  const [showCadence, setShowCadence] = useState(showMarkers);

  // Parse script to highlight markers
  const renderScript = () => {
    if (!showCadence) {
      return (
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{script}</p>
      );
    }

    // Simple rendering - in production, would process markers more thoroughly
    const lines = script.split('\n');

    return (
      <div className="space-y-4 text-sm leading-relaxed">
        {lines.map((line, index) => {
          // Check for cadence markers in brackets
          const hasPause = line.includes('[pause]');
          const hasBreath = line.includes('[breath]');
          const hasSlowDown = line.includes('[slow down]');

          if (hasPause || hasBreath || hasSlowDown) {
            const markerType = hasPause ? 'pause' : hasBreath ? 'breath' : 'slow';
            const markerLabel = hasPause ? 'PAUSE' : hasBreath ? 'BREATH' : 'SLOW';
            const cleanLine = line
              .replace('[pause]', '')
              .replace('[breath]', '')
              .replace('[slow down]', '')
              .trim();

            return (
              <div key={index}>
                {cleanLine && <p>{cleanLine}</p>}
                <div className="flex items-center gap-2 my-2">
                  <span
                    className={cn(
                      'px-2 py-0.5 text-xs font-mono rounded',
                      markerType === 'pause' && 'bg-neon-orange/20 text-neon-orange',
                      markerType === 'breath' && 'bg-neon-cyan/20 text-neon-cyan',
                      markerType === 'slow' && 'bg-neon-magenta/20 text-neon-magenta'
                    )}
                  >
                    {markerLabel}
                  </span>
                </div>
              </div>
            );
          }

          return line ? <p key={index}>{line}</p> : <br key={index} />;
        })}
      </div>
    );
  };

  return (
    <div>
      {/* Toggle for cadence markers */}
      <div className="flex items-center justify-end mb-4">
        <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={showCadence}
            onChange={(e) => setShowCadence(e.target.checked)}
            className="rounded border-border bg-muted"
          />
          Show cadence markers
        </label>
      </div>

      {/* Script content */}
      <div className="font-mono bg-muted/50 rounded-lg p-4 border border-border">
        {renderScript()}
      </div>

      {/* Word count */}
      <p className="mt-2 text-xs text-muted-foreground text-right">
        {script.split(/\s+/).length} words
      </p>
    </div>
  );
}

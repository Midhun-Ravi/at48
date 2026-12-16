import { useEffect, useState, type ComponentType } from 'react';
import { TriangleAlert } from 'lucide-react';
import type { ResultsMapDestinationItem } from './ResultsMapCanvas';

interface ResultsMapProps {
  destinations: ReadonlyArray<ResultsMapDestinationItem>;
  selectedDestId: string;
  onSelectDestination: (destId: string) => void;
}

/**
 * Client-only Results route overview map with a plain role="region" SSR fallback
 * and visually hidden polite live status announcement when selection changes.
 */
export default function ResultsMap({
  destinations,
  selectedDestId,
  onSelectDestination,
}: ResultsMapProps) {
  const [CanvasComponent, setCanvasComponent] =
    useState<ComponentType<{
      destinations: ReadonlyArray<ResultsMapDestinationItem>;
      selectedDestId: string;
      onSelectDestination: (destId: string) => void;
      onTileError: () => void;
    }> | null>(null);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    let mounted = true;
    import('./ResultsMapCanvas')
      .then(mod => {
        if (mounted) {
          setCanvasComponent(() => mod.default);
        }
      })
      .catch(() => {
        if (mounted) {
          setTileError(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selected = destinations.find(d => d.id === selectedDestId) ?? destinations[0];
  const liveStatus = selected
    ? `Showing route to ${selected.name}, ${selected.distanceKm} km`
    : '';

  return (
    <div
      role="region"
      aria-label="Destination routes map"
      className="at48-results-map relative h-full w-full overflow-hidden bg-surface-peach"
    >
      <p className="sr-only" aria-live="polite">
        {liveStatus}
      </p>

      {tileError ? (
        <div className="flex h-full w-full items-center justify-center p-4 text-center">
          <div className="inline-flex items-center gap-2 rounded-xl border border-verdict-tight-border bg-verdict-tight-bg px-3 py-2 type-label text-verdict-tight">
            <TriangleAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{liveStatus}</span>
          </div>
        </div>
      ) : CanvasComponent ? (
        <CanvasComponent
          destinations={destinations}
          selectedDestId={selectedDestId}
          onSelectDestination={onSelectDestination}
          onTileError={() => setTileError(true)}
        />
      ) : (
        <div className="h-full w-full bg-surface-peach" aria-hidden="true" />
      )}
    </div>
  );
}
